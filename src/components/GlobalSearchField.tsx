import { createMemo, createResource, createSignal, Show } from "solid-js";
import { useLibrary } from "../library/context";
import { searchEngines, type SearchOwner } from "../library/global-search";
import { createSearchSuggestions, suggestionLimit } from "../library/search-suggestions";
import { getRuntimeInfo, requestAede } from "../platform/desktop";
import { CatalogSearch } from "./CatalogSearch";
import { CatalogueArtwork } from "./CatalogueArtwork";
import { GlobalSearchArtwork } from "./GlobalSearchArtwork";

/** The header field: suggestions come only from connected Aède libraries, never from Internet providers. */
export function GlobalSearchField(props: {
  value: string;
  onInput: (value: string) => void;
  onSearch: (value: string) => void;
  onNavigate: (hash: string) => void;
  inputRef: (input: HTMLInputElement) => void;
}) {
  const library = useLibrary();
  const [runtime] = createResource(getRuntimeInfo);
  // A query set by navigation is not being typed and must not start a read.
  const [typed, setTyped] = createSignal("");
  type Scope = {
    owners: SearchOwner[];
    generation: ReturnType<typeof library.advancedSearch.scope>;
    policy: ReturnType<typeof library.parental.viewScope>;
  };
  const scope = createMemo<Scope | false>(
    () => {
      const owners = (["local", "server"] as const).flatMap((source) => {
        const session = source === "local" ? library.localSession() : library.serverSession();
        return session && library.parental.available(source) ? [{ source, session }] : [];
      });
      return owners.length && runtime()?.capabilities?.includes("global_search_v1")
        ? {
            owners,
            generation: library.advancedSearch.scope(),
            policy: library.parental.viewScope(),
          }
        : false;
    },
    false,
    {
      // A refreshed but identical session must not discard the visible rows.
      equals: (a, b) =>
        a === b ||
        (!!a &&
          !!b &&
          a.generation === b.generation &&
          a.policy === b.policy &&
          a.owners.length === b.owners.length &&
          a.owners.every(
            (row, n) => row.source === b.owners[n]?.source && row.session === b.owners[n]?.session,
          )),
    },
  );
  const suggestions = createSearchSuggestions({
    value: () => (typed() === props.value ? typed() : ""),
    scope,
    read: (query, held, admission) =>
      searchEngines(
        {
          query,
          kind: "all",
          offset: 0,
          limit: suggestionLimit,
          owners: held.owners,
          withoutMusic: true,
        },
        (path, query, source, owner) => requestAede(path, query, "GET", null, source, owner),
        admission.current,
      ),
  });
  return (
    <CatalogSearch
      inputRef={props.inputRef}
      value={props.value}
      onInput={(value) => {
        setTyped(value);
        props.onInput(value);
      }}
      onSearch={(value) => {
        setTyped("");
        props.onSearch(value);
      }}
      suggestions={suggestions.current()}
      suggesting={suggestions.loading()}
      suggestionArtwork={(item) => (
        <Show
          when={
            item.kind === "artists" || item.kind === "albums"
              ? item.hit.reference
              : item.hit.release
          }
          fallback={<GlobalSearchArtwork kind={item.kind} title={item.title} />}
        >
          {(reference) => (
            <CatalogueArtwork
              reference={reference()}
              fallbackRelease={
                item.kind === "artists" ? (item.hit.release ?? undefined) : undefined
              }
              class="global-search-artwork"
            />
          )}
        </Show>
      )}
      onSuggestion={(item) => {
        setTyped("");
        props.onNavigate(item.href);
      }}
    />
  );
}
