import { expect, it, vi } from "vitest";
import { analysisModel } from "../analysis-report/model";
import report from "../../docs/components/fixtures/analysis-results.json";
import { listenToEvent } from "./analysis-listening";

const track = "track:@phemios/local/one";
function setup(status = "idle", reference = "") {
  const state = { status, reference, index: 0, queue_id: 31 };
  return {
    state: () => state,
    canStart: () => true,
    busy: () => false,
    error: () => "",
    startReference: vi.fn(async () => {}),
    seek: vi.fn(async () => {}),
    action: vi.fn(async () => {}),
  };
}
it("starts the exact catalogue recording three seconds before full and partial report markers", async () => {
  for (const source_data of report.report.files) {
    const model = analysisModel({ source: "flaccompagnon", source_data, stale: false });
    const player = setup("playing", "track:other");
    for (const event of model.events) await listenToEvent(player, track, event.start);
    expect(player.startReference.mock.calls).toEqual([
      [track, 250, false],
      [track, 3550, false],
    ]);
    expect(player.seek).not.toHaveBeenCalled();
  }
});
it("clamps early clicks, seeks in the current queue and resumes only that occurrence", async () => {
  const playing = setup("playing", track);
  await listenToEvent(playing, track, 0.12);
  expect(playing.seek).toHaveBeenCalledWith(0);
  expect(playing.startReference).not.toHaveBeenCalled();
  const paused = setup("paused", track);
  await listenToEvent(paused, track, 7.001);
  expect(paused.seek).toHaveBeenCalledWith(4001);
  expect(paused.action).toHaveBeenCalledWith("resume");
  paused.action.mockClear();
  paused.seek.mockImplementationOnce(async () => {
    paused.state().queue_id++;
  });
  await listenToEvent(paused, track, 7);
  expect(paused.action).not.toHaveBeenCalled();
});
it("never opens report paths, invalid offsets or unavailable tracks", async () => {
  const player = setup();
  for (const start of [-1, Number.NaN, Infinity, 86401]) await listenToEvent(player, track, start);
  await listenToEvent(player, "/fictional/Complet.flac", 3.25);
  await listenToEvent({ ...player, busy: () => true }, track, 3.25);
  await listenToEvent({ ...player, canStart: () => false }, track, 3.25);
  expect(player.startReference).not.toHaveBeenCalled();
});
