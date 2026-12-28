import { For, Show, type JSX } from "solid-js";
import { t } from "../i18n";
import type { Suggestion, SuggestionGroup, Suggestions } from "../library/search-suggestions";
import "./SearchSuggestions.css";

const labels = {
  artists: "Artistes",
  albums: "Albums",
  tracks: "Pistes",
  collections: "Collections",
} as const;

/** Options in visual order, shared by the keyboard and the rendered rows. */
export const suggestionRows = (value: Suggestions | undefined): Suggestion[] =>
  [...(value?.literal ?? []), ...(value?.related ?? [])].flatMap((group) => group.items);

/** The list never takes focus: the search field keeps it and names the active option. */
export function SearchSuggestions(props: {
  id: string;
  query: string;
  suggestions: Suggestions;
  busy: boolean;
  /** Index into `suggestionRows`, then one more for the complete results. */
  active: number;
  artwork?: ((item: Suggestion) => JSX.Element) | undefined;
  onChoose: (index: number) => void;
}) {
  const rows = () => suggestionRows(props.suggestions);
  const group = (value: SuggestionGroup, near: boolean) => (
    <div
      role="group"
      aria-label={
        near ? `${t("Résultats proches")} · ${t(labels[value.kind])}` : t(labels[value.kind])
      }
    >
      <span class="search-suggestion-heading" aria-hidden="true">
        {t(labels[value.kind])}
      </span>
      <For each={value.items}>
        {(item) => {
          const index = () => rows().indexOf(item);
          return (
            <a
              id={`${props.id}-${index()}`}
              class="search-suggestion"
              role="option"
              tabindex="-1"
              href={item.href}
              aria-selected={props.active === index()}
              onClick={(event) => {
                event.preventDefault();
                props.onChoose(index());
              }}
            >
              <span class="search-suggestion-artwork" aria-hidden="true">
                {props.artwork?.(item)}
              </span>
              <span class="search-suggestion-text">
                <span>{item.title}</span>
                <Show when={item.detail}>
                  <small>{item.detail}</small>
                </Show>
              </span>
            </a>
          );
        }}
      </For>
    </div>
  );
  return (
    <div
      id={props.id}
      class="search-suggestions"
      role="listbox"
      aria-label={t("Suggestions de recherche")}
      aria-busy={props.busy}
      // Pressing a row must not blur the field, which would close the list before the click.
      onPointerDown={(event) => event.preventDefault()}
      onMouseDown={(event) => event.preventDefault()}
    >
      <For each={props.suggestions.literal}>{(value) => group(value, false)}</For>
      <Show when={props.suggestions.related.length}>
        <span class="search-suggestion-near" aria-hidden="true">
          {t("Résultats proches")}
        </span>
        <For each={props.suggestions.related}>{(value) => group(value, true)}</For>
      </Show>
      <Show when={!rows().length}>
        <p class="search-suggestion-empty">{t("Aucune suggestion dans la bibliothèque.")}</p>
      </Show>
      <button
        id={`${props.id}-${rows().length}`}
        class="search-suggestion search-suggestion-all"
        type="button"
        role="option"
        tabindex="-1"
        aria-selected={props.active === rows().length}
        onClick={() => props.onChoose(rows().length)}
      >
        {t("Voir tous les résultats pour « {0} »", props.query)}
      </button>
    </div>
  );
}
