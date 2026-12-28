import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { playbackControl } from "../platform/desktop";
import { createPlaybackAmbience, type Ambience } from "./playback-ambience";
vi.mock("../platform/desktop", () => ({ playbackControl: vi.fn() }));

const vinyl: Ambience = { kind: "vinyl", intensity: 52 };
const fm: Ambience = { kind: "fm", intensity: 67 };
const key = "phemios.ambience.v1";
let saved: Map<string, string>;

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(playbackControl).mockResolvedValue(null);
  saved = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => saved.set(key, value),
  });
});
afterEach(() => vi.unstubAllGlobals());

it("leaves a fresh player dry and only restores acknowledged device settings", async () => {
  const a = createPlaybackAmbience();
  await a.prepare();
  expect(a.value()).toEqual({ kind: "off", intensity: 40 });
  expect(playbackControl).not.toHaveBeenCalled();
  await a.choose(vinyl);
  expect([...saved]).toEqual([[key, JSON.stringify(vinyl)]]);
  const next = createPlaybackAmbience();
  expect(next.value()).toEqual(vinyl);
  await next.prepare();
  await next.prepare();
  expect(playbackControl).toHaveBeenCalledTimes(2);
  expect(playbackControl).toHaveBeenLastCalledWith("ambience", vinyl);
  await next.choose({ kind: "off", intensity: 52 });
  expect(createPlaybackAmbience().value()).toEqual({ kind: "off", intensity: 52 });
});
it("coalesces slider requests and keeps the mode paired with the latest intensity", async () => {
  let finish!: () => void;
  vi.mocked(playbackControl).mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  const a = createPlaybackAmbience();
  const first = a.choose(vinyl);
  await a.choose({ ...vinyl, intensity: 99 });
  await a.choose(fm);
  expect(a.value()).toEqual(fm);
  expect(saved.size).toBe(0);
  finish();
  await first;
  expect(vi.mocked(playbackControl).mock.calls).toEqual([
    ["ambience", vinyl],
    ["ambience", fm],
  ]);
  expect(createPlaybackAmbience().value()).toEqual(fm);
});
it("rolls a refused selection back to the last native value and keeps the error visible", async () => {
  const a = createPlaybackAmbience();
  await a.choose(vinyl);
  vi.mocked(playbackControl).mockRejectedValueOnce(Error("Unavailable"));
  await a.choose(fm);
  expect(a.error()).toMatch(/appliquer/);
  expect(a.value()).toEqual(vinyl);
  expect(saved.get(key)).toBe(JSON.stringify(vinyl));
  await a.choose(fm);
  expect(a.error()).toBe("");
});
it("does not prevent listening or overwrite storage when restoration fails", async () => {
  saved.set(key, JSON.stringify(vinyl));
  vi.mocked(playbackControl).mockRejectedValueOnce(Error("Unavailable"));
  const a = createPlaybackAmbience();
  await a.prepare();
  expect(a.value().kind).toBe("off");
  expect(a.error()).toBeTruthy();
  expect(saved.get(key)).toBe(JSON.stringify(vinyl));
});
it.each([
  "{",
  "null",
  '{"kind":"am","intensity":30}',
  '{"kind":"fm","intensity":-1}',
  '{"kind":"vinyl","intensity":100.5}',
])("preserves malformed local settings (%s)", async (raw) => {
  saved.set(key, raw);
  const a = createPlaybackAmbience();
  await a.prepare();
  expect(a.error()).toBeTruthy();
  expect(a.value().kind).toBe("off");
  expect(playbackControl).not.toHaveBeenCalled();
  expect(saved.get(key)).toBe(raw);
});
it("keeps live audio usable if the device cannot save the choice", async () => {
  vi.stubGlobal("localStorage", {
    getItem: () => null,
    setItem: () => {
      throw Error("disk full");
    },
  });
  const a = createPlaybackAmbience();
  await a.choose(fm);
  expect(a.value()).toEqual(fm);
  expect(a.error()).toMatch(/non mémorisée/);
});
