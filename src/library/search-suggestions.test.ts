import { createRoot, createSignal } from "solid-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { GlobalHit, GlobalReply } from "./global-search";
import { createSearchSuggestions, projectSuggestions, suggestible } from "./search-suggestions";

const hit = (kind: string, title: string, source = "local"): GlobalHit => ({
  reference: `${kind}:@phemios/${source}/${title.toLowerCase().replaceAll(" ", "-")}`,
  title,
  detail: "",
  release: null,
});
const page = (items: GlobalHit[]) => ({ items, total: items.length, offset: 0, limit: 4 });
const reply = (title: string): GlobalReply => ({
  sources: [{ source: "local", groups: { albums: page([hit("release", title)]) } }],
  errors: [],
});

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

it("asks only for a real name of at least two characters", () => {
  for (const value of ["", " ", "a", "  a ", "browse-v1:{}", "aede:artist:x", "x".repeat(121)])
    expect(suggestible(value)).toBeUndefined();
  expect(suggestible("  quiet ")).toBe("quiet");
});

it("puts the best fitting kind first, hides empty kinds and keeps near matches apart", () => {
  const view = projectSuggestions(
    {
      sources: [
        {
          source: "local",
          groups: {
            artists: page([]),
            albums: page([hit("release", "A Quiet Harbour")]),
            tracks: page([hit("track", "Harbour")]),
          },
          related: { artists: [hit("artist", "Harbor Trio")] },
        },
      ],
      errors: [],
    },
    "HARBOUR",
  );
  expect(view.literal.map((group) => group.kind)).toEqual(["tracks", "albums"]);
  expect(view.related.map((group) => group.items[0]!.title)).toEqual(["Harbor Trio"]);
  expect(view.literal[0]!.items[0]!.href).toMatch(/^#\//);
});

it("shows both libraries within the limit and names each origin", () => {
  const rows = (source: string) =>
    page(["One", "Two", "Three", "Four"].map((title) => hit("release", title, source)));
  const [albums] = projectSuggestions(
    {
      sources: [
        { source: "local", groups: { albums: rows("local") } },
        { source: "server", groups: { albums: rows("server") } },
      ],
      errors: [],
    },
    "o",
  ).literal;
  expect(albums!.items.map((item) => item.key.split(":")[0])).toEqual([
    "local",
    "server",
    "local",
    "server",
  ]);
  expect(albums!.items.every((item) => item.detail)).toBe(true);
});

function scene() {
  const answers: { query: string; finish: (value: GlobalReply) => void }[] = [];
  return createRoot((dispose) => {
    const [value, setValue] = createSignal("");
    const [scope, setScope] = createSignal<object | false>({});
    const suggestions = createSearchSuggestions({
      value,
      scope,
      read: (query) => new Promise((finish) => answers.push({ query, finish })),
    });
    return { answers, setValue, setScope, suggestions, dispose };
  });
}
const titles = (view: ReturnType<typeof scene>) =>
  view.suggestions.current()?.literal.flatMap((group) => group.items.map((item) => item.title));

it("sends one request for fast typing and ignores a late answer to an earlier text", async () => {
  const view = scene();
  for (const value of ["qu", "qui", "quiet"]) {
    view.setValue(value);
    await vi.advanceTimersByTimeAsync(60);
  }
  expect(view.answers).toHaveLength(0);
  await vi.advanceTimersByTimeAsync(200);
  expect(view.answers.map((row) => row.query)).toEqual(["quiet"]);
  view.setValue("QUIET harbour");
  await vi.advanceTimersByTimeAsync(200);
  view.answers[1]!.finish(reply("Quiet Harbour"));
  await vi.advanceTimersByTimeAsync(0);
  view.answers[0]!.finish(reply("Quiet Rooms"));
  await vi.advanceTimersByTimeAsync(0);
  expect(titles(view)).toEqual(["Quiet Harbour"]);
  view.setValue("");
  expect(view.suggestions.current()).toBeUndefined();
  view.dispose();
});

it("drops the previous account's rows and its pending answer at once", async () => {
  const view = scene();
  view.setValue("quiet");
  await vi.advanceTimersByTimeAsync(200);
  view.answers[0]!.finish(reply("Quiet Rooms"));
  await vi.advanceTimersByTimeAsync(0);
  expect(titles(view)).toEqual(["Quiet Rooms"]);
  view.setScope({});
  expect(titles(view)).toBeUndefined();
  view.setScope(false);
  view.answers[1]!.finish(reply("Other account"));
  await vi.advanceTimersByTimeAsync(0);
  expect(titles(view)).toBeUndefined();
  view.dispose();
});
