import { expect, it, vi } from "vitest";
import { requestAede } from "../platform/desktop";
import { presentationRead } from "./presentation-read";
import { afterAedeReadContention } from "./aede-read-contention";

vi.mock("../platform/desktop", () => ({ requestAede: vi.fn() }));
const owner = {
  server: "https://music.example",
  account: { id: "one", username: "one", role: "user" },
};
const path = "/api/v1/presentation/albums";
const query = { offset: "0", limit: "50" };

it("shares only live views from the same login and source, without retaining successful pages", async () => {
  let finish!: (value: string) => void;
  const gate = new Promise<string>((resolve) => {
    finish = resolve;
  });
  vi.mocked(requestAede).mockReset().mockReturnValueOnce(gate).mockResolvedValue("other");
  let current = true;
  const a = presentationRead(path, query, "local", owner, () => current);
  const b = presentationRead(path, { limit: "50", offset: "0" }, "local", owner, () => true);
  current = false;
  expect(await presentationRead(path, query, "local", { ...owner }, () => true)).toBe("other");
  expect(await presentationRead(path, query, "server", owner, () => true)).toBe("other");
  expect(requestAede).toHaveBeenCalledTimes(3);
  finish("shared");
  expect(await a).toBeUndefined();
  expect(await b).toBe("shared");
  expect(await presentationRead(path, query, "local", owner, () => true)).toBe("other");
  expect(requestAede).toHaveBeenCalledTimes(4);
});

it("releases a failed read for the next view", async () => {
  vi.mocked(requestAede)
    .mockReset()
    .mockRejectedValueOnce(Error("offline"))
    .mockResolvedValueOnce("next");
  const read = () => presentationRead(path, query, "server", owner, () => true);
  await expect(read()).rejects.toThrow("offline");
  expect(await read()).toBe("next");
});

it("does not multiply a completed native retry window", async () => {
  vi.useFakeTimers();
  try {
    const read = vi.fn(async () => {
      vi.advanceTimersByTime(2250);
      throw Error("Aède est occupé. Réessayez dans quelques instants.");
    });
    await expect(afterAedeReadContention(read, () => true)).rejects.toThrow("occupé");
    expect(read).toHaveBeenCalledTimes(1);
  } finally {
    vi.useRealTimers();
  }
});

it("retires a rapid series of artist and album pages without losing the last selection", async () => {
  let release!: () => void;
  const gate = new Promise<void>((done) => {
    release = done;
  });
  vi.mocked(requestAede)
    .mockReset()
    .mockImplementation(async (_path, parameters) => {
      await gate;
      return parameters?.ref;
    });
  let selected = -1;
  const answers = Array.from({ length: 100 }, (_, index) => {
    selected = index;
    const endpoint = index % 2 ? "/api/v1/presentation/tracks" : "/api/v1/presentation/albums";
    return presentationRead(
      endpoint,
      { ref: String(index) },
      "local",
      owner,
      () => selected === index,
    );
  });
  expect(requestAede).toHaveBeenCalledTimes(3);
  release();
  const values = await Promise.all(answers);
  expect(values.filter((value) => value !== undefined)).toEqual(["99"]);
  expect(requestAede).toHaveBeenCalledTimes(4);
});

it.each([true, false])(
  "only reports a shared failure to the active view (first retired: %s)",
  async (firstRetired) => {
    let retired = false;
    vi.mocked(requestAede).mockReset().mockRejectedValueOnce(Error("offline"));
    const first = presentationRead(path, query, "local", owner, () => !firstRetired || !retired);
    const second = presentationRead(path, query, "local", owner, () => firstRetired || !retired);
    retired = true;
    const results = await Promise.allSettled([first, second]);
    expect(requestAede).toHaveBeenCalledTimes(1);
    expect(results[firstRetired ? 0 : 1]).toEqual({ status: "fulfilled", value: undefined });
    expect(results[firstRetired ? 1 : 0]).toEqual({ status: "rejected", reason: Error("offline") });
  },
);
