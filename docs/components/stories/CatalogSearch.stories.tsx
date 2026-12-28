import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { createSignal, For } from "solid-js";
import { expect, fireEvent, userEvent, waitFor, within } from "storybook/test";
import { changeLanguage } from "../../../src/i18n";
import { projectSuggestions, suggestible } from "../../../src/library/search-suggestions";
import type { Section } from "../../../src/navigation/routes";
import { CatalogSearch } from "../../../src/components/CatalogSearch";
const meta = {
  title: "Controls/CatalogSearch",
  component: CatalogSearch,
  args: { value: "", onInput: () => {} },
  render: () => {
    const [scope, setScope] = createSignal<Section>("albums"),
      [value, setValue] = createSignal(""),
      [submitted, setSubmitted] = createSignal("");
    return (
      <>
        <CatalogSearch value={value()} onInput={setValue} onSearch={setSubmitted} />
        <div class="component-controls">
          <For each={["albums", "tags", "radio", "playback"] as const}>
            {(name) => <button onClick={() => setScope(name)}>{name}</button>}
          </For>
        </div>
        <output aria-label="Origin">{scope()}</output>
        <output aria-label="Submitted">{submitted()}</output>
      </>
    );
  },
} satisfies Meta<typeof CatalogSearch>;
export default meta;
type Story = StoryObj<typeof meta>;
export const ContextAndRetainedQueries: Story = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const input = c.getByRole<HTMLInputElement>("searchbox", {
      name: "Rechercher dans toutes les sources",
    });
    await userEvent.type(input, "Morning Rain");
    await userEvent.click(c.getByRole("button", { name: "radio" }));
    expect(input).toBeEnabled();
    expect(input).toHaveValue("Morning Rain");
    expect(c.getByLabelText("Submitted")).toHaveTextContent("");
    expect(c.queryByRole("button", { name: "Lancer la recherche" })).toBeNull();
    await userEvent.dblClick(input);
    expect(input.value.slice(input.selectionStart!, input.selectionEnd!)).toBe("Morning Rain");
    expect(c.getByLabelText("Submitted")).toHaveTextContent("");
    await userEvent.keyboard("Evening Rain{Enter}");
    expect(c.getByLabelText("Submitted")).toHaveTextContent("Evening Rain");
    expect(c.getByRole("link", { name: "Recherche avancée" })).toHaveAttribute(
      "href",
      "#/advanced-search",
    );
    canvasElement.dataset.globalHeaderChecked = "passed";
  },
};

const album = (title: string, detail: string) => ({
  reference: `release:@phemios/local/${title}`,
  title,
  detail,
  release: null,
});
const page = (items: ReturnType<typeof album>[]) => ({
  items,
  total: items.length,
  offset: 0,
  limit: 4,
});

export const LibrarySuggestions: Story = {
  render: () => {
    const [value, setValue] = createSignal(""),
      [submitted, setSubmitted] = createSignal(""),
      [chosen, setChosen] = createSignal("");
    const suggestions = () => {
      const query = suggestible(value());
      if (!query) return undefined;
      const known = query.toLowerCase().startsWith("ha");
      return projectSuggestions(
        {
          sources: [
            {
              source: "local",
              groups: known
                ? {
                    albums: page([
                      album("Harbour Lights", "Mira Holt"),
                      album(
                        "Harbour songs from a very long evening that never seems to end",
                        "Various Hands",
                      ),
                    ]),
                  }
                : {},
              related: known ? { albums: [album("Strange Harbour", "Mira Holt")] } : {},
            },
          ],
          errors: [],
        },
        query,
      );
    };
    return (
      <div style={{ "min-height": "460px" }}>
        <CatalogSearch
          value={value()}
          onInput={setValue}
          onSearch={setSubmitted}
          suggestions={suggestions()}
          onSuggestion={(item) => setChosen(item.title)}
        />
        <output aria-label="Submitted">{submitted()}</output>
        <output aria-label="Chosen">{chosen()}</output>
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    const input = c.getByRole<HTMLInputElement>("combobox");
    const list = () => c.queryByRole("listbox");
    const options = () => c.getAllByRole("option");
    await userEvent.type(input, "h");
    expect(list()).toBeNull();
    await userEvent.type(input, "ar");
    expect(input).toHaveAttribute("aria-expanded", "true");
    expect(options()).toHaveLength(4);
    expect(c.getByRole("group", { name: "Résultats proches · Albums" })).toBeVisible();

    const field = input.closest("form")!.getBoundingClientRect(),
      popup = list()!.getBoundingClientRect();
    expect(Math.abs(popup.left - field.left)).toBeLessThan(2);
    expect(Math.abs(popup.width - field.width)).toBeLessThan(3);
    expect(popup.top).toBeGreaterThanOrEqual(field.bottom);
    expect(list()!.scrollWidth).toBeLessThanOrEqual(list()!.clientWidth);
    for (const option of options())
      expect(option.getBoundingClientRect().height).toBeGreaterThanOrEqual(44);

    // Enter without a selected row opens the complete results.
    await userEvent.keyboard("{Enter}");
    expect(c.getByLabelText("Submitted")).toHaveTextContent("har");
    expect(list()).toBeNull();

    await userEvent.type(input, "b");
    await userEvent.keyboard("{ArrowDown}{ArrowDown}");
    expect(options()[1]).toHaveAttribute("aria-selected", "true");
    expect(input.getAttribute("aria-activedescendant")).toBe(options()[1]!.id);
    await userEvent.keyboard("{ArrowUp}{ArrowUp}");
    expect(options()[3]).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowDown}{Enter}");
    expect(c.getByLabelText("Chosen")).toHaveTextContent("Harbour Lights");
    expect(c.getByLabelText("Submitted")).toHaveTextContent("har");
    expect(document.activeElement).toBe(input);

    await userEvent.type(input, "o");
    await userEvent.keyboard("{Escape}");
    expect(list()).toBeNull();
    expect(input).toHaveValue("harbo");
    await userEvent.type(input, "u");
    await userEvent.click(options()[2]!);
    expect(c.getByLabelText("Chosen")).toHaveTextContent("Strange Harbour");
    await userEvent.type(input, "r");
    // A real browser sends no blur to an unfocused window, so the event is explicit here.
    fireEvent.blur(input);
    await waitFor(() => expect(list()).toBeNull());

    await userEvent.clear(input);
    await userEvent.type(input, "zz");
    expect(c.getByText("Aucune suggestion dans la bibliothèque.")).toBeVisible();
    changeLanguage("en");
    await waitFor(() => expect(c.getByText("See all results for “zz”")).toBeVisible());
    changeLanguage("fr");
    await userEvent.clear(input);
    await userEvent.type(input, "har");
    canvasElement.dataset.suggestionsChecked = "passed";
  },
};
export const NarrowSuggestions: Story = {
  ...LibrarySuggestions,
  decorators: [
    (Story) => (
      <div style={{ width: "340px", "max-width": "100%" }}>
        <Story />
      </div>
    ),
  ],
};
