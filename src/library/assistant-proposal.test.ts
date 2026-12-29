import { expect, it } from "vitest";
import { collectionSuggestion, tagSuggestion } from "./assistant-proposal";

it("admits a collection draft and refuses an empty rule", () => {
  expect(collectionSuggestion('{"name":" Jazz ","expression":"genre:Jazz"}')).toEqual({
    name: "Jazz",
    expression: "genre:Jazz",
  });
  expect(() => collectionSuggestion('{"name":"Jazz","expression":""}')).toThrow();
});

it("only admits bounded, nonempty values for known tag fields", () => {
  expect(tagSuggestion('{"fields":{"genre":[" Jazz "],"year":["1960"]}}')).toEqual([
    { field: "genre", values: ["Jazz"] },
    { field: "year", values: ["1960"] },
  ]);
  for (const fields of [
    { __proto__: null, comment: ["unexpected"] },
    { title: [] },
    { track: ["third"] },
    { year: ["19xx"] },
    { title: ["Bad\tValue"] },
  ])
    expect(() => tagSuggestion(JSON.stringify({ fields }))).toThrow();
});

it("handles an Aède search prefix and refuses line breaks that a one-line field would erase", () => {
  expect(
    collectionSuggestion(
      JSON.stringify({ name: "Rock", expression: 'aede:genre:"Hard Rock" played:0' }),
    ).expression,
  ).toBe('genre:"Hard Rock" played:0');
  for (const [name, expression] of [
    ["Rock\n90", "genre:rock"],
    ["Rock", "genre:rock\nyear:1990"],
    ["Rock", "aede:"],
    ["Rock", "é".repeat(4097)],
  ]) {
    expect(() => collectionSuggestion(JSON.stringify({ name, expression }))).toThrow();
  }
});

it("rejects impossible track and disc positions while preserving valid multi-disc entries", () => {
  expect(tagSuggestion('{"fields":{"disc":["2/2"],"track":["7/12"]}}')).toHaveLength(2);
  for (const fields of [{ track: ["12/7"] }, { disc: ["3/2"] }, { artist: ["A\u0085B"] }])
    expect(() => tagSuggestion(JSON.stringify({ fields }))).toThrow();
});
