import { createEffect, createMemo, createSignal, on, onCleanup } from "solid-js";
import type { GlobalHit, GlobalKind, GlobalReply } from "./global-search";
import { createDiagnosticRead, type ReadAdmission } from "./diagnostic-read";
import { normalizeName } from "./filtering";
import { collectionSearchInput, validSearchInput } from "./search-input";
import { sourceLabel, type SourceId } from "./sources";
import { collectionHref } from "../navigation/collection-menu";
import { musicEntityLink } from "./music-entity";

export const suggestionLimit = 4;
const kinds = ["artists", "albums", "tracks", "collections"] as const satisfies GlobalKind[];
export type SuggestionKind = (typeof kinds)[number];
export interface Suggestion {
  key: string;
  kind: SuggestionKind;
  title: string;
  detail: string;
  href: string;
  hit: GlobalHit;
}
export interface SuggestionGroup {
  kind: SuggestionKind;
  items: Suggestion[];
}
/** Literal matches and near ones stay apart, so a guess is never presented as an exact answer. */
export interface Suggestions {
  literal: SuggestionGroup[];
  related: SuggestionGroup[];
}

/** One letter matches most of a library; a collection rule is not a name to complete. */
export function suggestible(value: string): string | undefined {
  const query = value.trim();
  return query.length >= 2 && validSearchInput(query) && !collectionSearchInput(query)
    ? query
    : undefined;
}

/** Keep Aède's order within a kind; the kind whose best title fits the text comes first. */
export function projectSuggestions(reply: GlobalReply, query: string): Suggestions {
  const several = reply.sources.length > 1;
  const wanted = normalizeName(query);
  const row = (kind: SuggestionKind, source: SourceId, hit: GlobalHit): Suggestion => ({
    key: `${source}:${kind}:${kind === "collections" ? hit.id : hit.reference}`,
    kind,
    title: hit.title,
    detail: [hit.detail, several ? sourceLabel(source) : ""].filter(Boolean).join(" · "),
    href:
      kind === "collections"
        ? collectionHref(hit.id ?? "", source)
        : musicEntityLink(hit.reference ?? ""),
    hit,
  });
  const project = (
    read: (source: GlobalReply["sources"][number], kind: SuggestionKind) => GlobalHit[],
  ) =>
    kinds
      .map((kind) => {
        const lists = reply.sources.map((source) =>
          read(source, kind).map((hit) => row(kind, source.source, hit)),
        );
        // Alternate between libraries: the second one must not be pushed out entirely.
        const items: Suggestion[] = [];
        for (let n = 0; n < suggestionLimit; n++)
          for (const list of lists) items.push(...list.slice(n, n + 1));
        return { kind, items: items.slice(0, suggestionLimit) };
      })
      .filter((group) => group.items.length);
  const fit = (group: SuggestionGroup) => {
    const title = normalizeName(group.items[0]!.title);
    return title === wanted ? 0 : title.startsWith(wanted) ? 1 : 2;
  };
  return {
    literal: project((source, kind) => source.groups[kind]?.items ?? []).sort(
      (a, b) => fit(a) - fit(b),
    ),
    related: project((source, kind) =>
      kind === "collections" ? [] : (source.related?.[kind] ?? []),
    ),
  };
}

/** Read after a short pause in typing. A failure offers nothing here: Enter opens the full results, which report it. */
export function createSearchSuggestions<Scope extends object>(input: {
  value: () => string;
  /** Replaced with the account, library or parental view; earlier rows then disappear at once. */
  scope: () => Scope | false;
  read: (query: string, scope: Scope, admission: ReadAdmission) => Promise<GlobalReply>;
  delay?: number;
}) {
  const [settled, setSettled] = createSignal<string>();
  createEffect(
    on(input.value, (value) => {
      const query = suggestible(value);
      if (!query) {
        setSettled(undefined);
        return;
      }
      const timer = setTimeout(() => setSettled(query), input.delay ?? 180);
      onCleanup(() => clearTimeout(timer));
    }),
  );
  const request = createMemo(() => {
    const scope = input.scope(),
      query = settled();
    return scope && query ? { scope, query } : false;
  });
  const read = createDiagnosticRead(
    request,
    async (held, admission) =>
      projectSuggestions(await input.read(held.query, held.scope, admission), held.query),
    // Rows of the previous letter stay visible until the next answer, only within one scope.
    { retainWithin: (held) => held.scope },
  );
  return {
    current: () => (suggestible(input.value()) ? read.current() : undefined),
    loading: read.loading,
  };
}
