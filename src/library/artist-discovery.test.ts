import { expect, it } from "vitest";
import { parseArtistDiscovery } from "./artist-discovery";
const seed = "artist:@phemios/local/first";
const row = {
  reference: "artist:@phemios/local/second",
  release: "release:@phemios/local/two",
  title: "Two",
  year: null,
  name: "Second",
  album_count: 2,
  cover_available: true,
  reasons: [{ kind: "musician", detail: "Alex" }],
};
const value = { reference: seed, linked: [row], similar: [] };
it("keeps local artist and edition tokens, order and empty categories", () => {
  expect(parseArtistDiscovery(value, seed)).toEqual({ linked: [row], similar: [] });
  expect(parseArtistDiscovery({ ...value, linked: [] }, seed)).toEqual({ linked: [], similar: [] });
});
it("refuses stale seeds, foreign covers, invalid evidence and duplicate artists", () => {
  for (const patch of [
    { reference: seed },
    { release: "release:remote" },
    { reference: "artist:remote" },
    { album_count: 0 },
    { cover_available: null },
    { reasons: [] },
    { reasons: [{ kind: "genre", detail: "pop" }] },
    { reasons: [{ kind: "musician", detail: "" }] },
  ]) {
    expect(() =>
      parseArtistDiscovery({ ...value, linked: [{ ...row, ...patch }] }, seed),
    ).toThrow();
  }
  expect(() => parseArtistDiscovery(value, row.reference)).toThrow();
  expect(() =>
    parseArtistDiscovery(
      { ...value, similar: [{ ...row, reasons: [{ kind: "genre", detail: "Folk" }] }] },
      seed,
    ),
  ).toThrow();
});

it("matches legacy server seeds and detects aliases after native qualification", () => {
  const remote = {
    ...row,
    reference: "artist:@phemios/server/second",
    release: "release:@phemios/server/two",
  };
  const response = { reference: "artist:@phemios/server/first", linked: [remote], similar: [] };
  expect(parseArtistDiscovery(response, "artist:first").linked).toEqual([remote]);
  for (const reference of ["artist:first", "artist:@phemios/server/", "artist:@phemios/other/id"]) {
    expect(() =>
      parseArtistDiscovery({ ...response, linked: [{ ...remote, reference }] }, response.reference),
    ).toThrow();
  }
});
