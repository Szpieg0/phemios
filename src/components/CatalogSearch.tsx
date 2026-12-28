import { createSignal, createUniqueId, Show, type JSX } from "solid-js";
import { t } from "../i18n";
import { Icon } from "./Icon";
import { SearchField } from "./SearchField";
import { SearchSuggestions, suggestionRows } from "./SearchSuggestions";
import { searchInputLimit, validSearchInput } from "../library/search-input";
import type { Suggestion, Suggestions } from "../library/search-suggestions";
/** Submit a literal global query independently of the current page's retained filters. */
export function CatalogSearch(props: {
  value: string;
  onInput: (value: string) => void;
  onSearch?: (value: string) => void;
  inputRef?: (input: HTMLInputElement) => void;
  /** Library matches for the current text; without them the field is a plain search box. */
  suggestions?: Suggestions | undefined;
  suggesting?: boolean | undefined;
  suggestionArtwork?: ((item: Suggestion) => JSX.Element) | undefined;
  onSuggestion?: ((item: Suggestion) => void) | undefined;
}) {
  let field: HTMLInputElement | undefined;
  const id = `search-suggestions-${createUniqueId()}`;
  // Only typing opens the list: a query restored by navigation must not cover the page.
  const [open, setOpen] = createSignal(false);
  const [active, setActive] = createSignal(-1);
  const shown = () => (open() ? props.suggestions : undefined);
  const rows = () => suggestionRows(shown());
  const close = () => {
    setOpen(false);
    setActive(-1);
  };
  const submit = () => {
    const value = props.value.trim();
    if (!validSearchInput(value)) {
      field?.setCustomValidity(t("Cette recherche dépasse la longueur autorisée."));
      field?.reportValidity();
      return;
    }
    close();
    if (value) props.onSearch?.(value);
  };
  const choose = (index: number) => {
    const item = rows()[index];
    if (!item) return submit();
    close();
    props.onSuggestion?.(item);
  };
  const move = (step: number) => {
    // The extra option after the rows opens the complete results.
    const count = rows().length + 1;
    setActive((value) => (value < 0 ? (step > 0 ? 0 : count - 1) : (value + step + count) % count));
    document.getElementById(`${id}-${active()}`)?.scrollIntoView({ block: "nearest" });
  };
  return (
    <SearchField
      onSearchSubmit={(event) => {
        event.preventDefault();
        if (shown() && active() >= 0) choose(active());
        else submit();
      }}
      leading={
        <a
          class="advanced-search-action"
          href="#/advanced-search"
          title={t("Recherche avancée")}
          aria-label={t("Recherche avancée")}
        >
          <Icon name="search" />
          <span>{t("Avancée")}</span>
        </a>
      }
      trailing={
        <Show when={shown()}>
          {(suggestions) => (
            <SearchSuggestions
              id={id}
              query={props.value.trim()}
              suggestions={suggestions()}
              busy={props.suggesting === true}
              active={active()}
              artwork={props.suggestionArtwork}
              onChoose={choose}
            />
          )}
        </Show>
      }
      ref={(element) => {
        field = element;
        props.inputRef?.(element);
      }}
      {...(props.onSuggestion
        ? {
            role: "combobox" as const,
            "aria-autocomplete": "list" as const,
            "aria-haspopup": "listbox" as const,
          }
        : {})}
      aria-expanded={props.onSuggestion ? !!shown() : undefined}
      aria-controls={shown() ? id : undefined}
      aria-activedescendant={shown() && active() >= 0 ? `${id}-${active()}` : undefined}
      maxlength={searchInputLimit}
      aria-label={t("Rechercher dans toutes les sources")}
      placeholder={t("Artiste, album, piste, radio ou podcast…")}
      value={props.value}
      onInput={(event) => {
        event.currentTarget.setCustomValidity("");
        setActive(-1);
        setOpen(true);
        props.onInput(event.currentTarget.value);
      }}
      onBlur={close}
      onKeyDown={(event) => {
        if (event.isComposing || !shown()) return;
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          move(event.key === "ArrowDown" ? 1 : -1);
        } else if (event.key === "Escape") {
          // The first Escape closes the list; the next one clears the text as before.
          event.preventDefault();
          close();
        }
      }}
    />
  );
}
