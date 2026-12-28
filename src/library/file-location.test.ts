import { expect, it, vi } from "vitest";
import { canRevealFile, revealFile } from "./file-location";
import type { AccountSession } from "./server";

const track = "track:@phemios/local/opening";
const session = (role: AccountSession["account"]["role"]): AccountSession => ({
  server: "http://127.0.0.1:8787",
  account: { id: "listener", username: "listener", role },
});

it("offers the action only for a local file, an allowed account and a capable host", () => {
  const allowed = {
    reference: track,
    session: session("user"),
    capabilities: ["library_folder_actions"],
  };
  expect(canRevealFile(allowed)).toBe(true);
  expect(canRevealFile({ ...allowed, reference: "track:@phemios/server/opening" })).toBe(false);
  expect(canRevealFile({ ...allowed, reference: null })).toBe(false);
  expect(canRevealFile({ ...allowed, session: undefined })).toBe(false);
  expect(canRevealFile({ ...allowed, session: session("auditor") })).toBe(false);
  expect(canRevealFile({ ...allowed, capabilities: undefined })).toBe(false);
});

function host(capabilities: string[] = ["library_track_location_v1"]) {
  let current = true;
  const reveal = vi.fn(async () => {});
  const read = vi.fn(async (path: string): Promise<unknown> =>
    path === "/api/v1/status" ? { capabilities } : { id: "root.opaque", directory: false },
  );
  return { read, reveal, current: () => current, retire: () => (current = false) };
}

it("hands over the engine's selector, never a path", async () => {
  const view = host();
  await revealFile(track, view);
  expect(view.read).toHaveBeenLastCalledWith("/api/me/v1/folders", { ref: track });
  expect(view.reveal).toHaveBeenCalledExactlyOnceWith("root.opaque");
});

it("does nothing after an account change during either read", async () => {
  for (const step of [1, 2]) {
    const view = host();
    const answer = view.read.getMockImplementation()!;
    view.read.mockImplementation(async (path) => {
      if (view.read.mock.calls.length === step) view.retire();
      return answer(path);
    });
    await revealFile(track, view);
    expect(view.read).toHaveBeenCalledTimes(step);
    expect(view.reveal).not.toHaveBeenCalled();
  }
});

it("reports an older engine, a missing file and a malformed answer without opening anything", async () => {
  const old = host([]);
  await expect(revealFile(track, old)).rejects.toThrow("Mettez à jour Aède");
  const missing = host();
  missing.read.mockImplementation(async (path) => {
    if (path === "/api/v1/status") return { capabilities: ["library_track_location_v1"] };
    throw new Error("Rescannez la bibliothèque.");
  });
  await expect(revealFile(track, missing)).rejects.toThrow("Rescannez");
  const malformed = host();
  malformed.read.mockImplementation(async (path) =>
    path === "/api/v1/status" ? { capabilities: ["library_track_location_v1"] } : { path: "/x" },
  );
  await expect(revealFile(track, malformed)).rejects.toThrow("incohérente");
  for (const view of [old, missing, malformed]) expect(view.reveal).not.toHaveBeenCalled();
});
