import { createSignal } from "solid-js";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { expect, userEvent, within } from "storybook/test";
import { DjSettingsView } from "../../../src/components/DjSettingsView";
import {
  defaultDjSettings,
  parseDjSettings,
  type DjPreviewContext,
  type DjTurn,
} from "../../../src/dj/settings";

const meta = {
  title: "Settings/DJ",
  component: DjSettingsView,
  args: {
    value: defaultDjSettings,
    model: "fictional-model",
    supported: true,
    loading: false,
    busy: false,
    queue: {
      current: { title: "Signal 87", artist: "Quartz Parade" },
      next: { title: "Lignes de fuite", artist: "Les Veilleurs d’étain" },
    },
    programme: "fictional",
    listener: "",
    turns: [],
    message: "",
    storageError: "",
    error: "",
    onChange: () => {},
    onSave: () => {},
    onConfigure: () => {},
    onListener: () => {},
    onProgramme: () => {},
    onPreview: () => {},
    onReset: () => {},
  },
} satisfies Meta<typeof DjSettingsView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Preview: Story = {
  render: (args) => {
    const [value, setValue] = createSignal(args.value);
    const [turns, setTurns] = createSignal<readonly DjTurn[]>([]);
    const [programme, setProgramme] = createSignal<DjPreviewContext["kind"]>("fictional");
    const [listener, setListener] = createSignal("");
    return (
      <div
        id="settings-panel"
        class="settings-page"
        style={{ padding: "16px", "max-width": "1080px" }}
      >
        <DjSettingsView
          {...args}
          value={value()}
          programme={programme()}
          listener={listener()}
          turns={turns()}
          onChange={(patch) => {
            setValue((old) =>
              patch.profiles
                ? { ...old, profiles: patch.profiles }
                : parseDjSettings({ ...old, ...patch }),
            );
            setTurns([]);
          }}
          onProgramme={(kind) => {
            setProgramme(kind);
            setTurns([]);
          }}
          onListener={setListener}
          onReset={() => {
            setTurns([]);
            setListener("");
          }}
          onPreview={() => {
            const script = value().partner
              ? "Zed — Tu voulais une sortie.\nMarceau — Une sortie ? J’avais demandé un rappel ! Bon, va pour Lignes de fuite."
              : "On reste ensemble pour Lignes de fuite.";
            setTurns([...turns(), { listener: listener(), script }]);
            setListener("");
          }}
        />
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const choose = async (label: string, name: string) => {
      const field = canvas.getByRole("combobox", { name: label });
      await userEvent.click(field);
      await userEvent.click(await within(document.body).findByRole("option", { name }));
      expect(field).toHaveTextContent(name);
    };
    expect(canvas.getByText("DJ en cours de développement")).toBeVisible();
    await choose("Personnage", "Zed · Minimaliste");
    expect(canvas.getByText("Tu veux la suite ? Moi aussi.")).toBeVisible();
    const calendar = canvas.getByRole("checkbox", { name: "Calendrier" });
    expect(calendar).not.toBeChecked();
    await userEvent.click(calendar);
    expect(calendar).toBeChecked();
    const generate = canvas.getByRole("button", { name: "Générer le texte" });
    const script = canvas.getByRole("textbox", { name: "Texte du DJ" });
    expect(script).toHaveAttribute("readonly");
    await userEvent.click(generate);
    expect(script).toHaveValue("Zed — On reste ensemble pour Lignes de fuite.");
    await userEvent.click(canvas.getByRole("button", { name: "Effacer l’échange" }));
    expect(script).toHaveValue("");
    await choose("Partenaire d’antenne", "Marceau · Radio libre");
    await userEvent.click(canvas.getByText("Caractère du DJ"));
    const zed = canvas.getByRole("textbox", { name: "Caractère de Zed" });
    const marceau = canvas.getByRole("textbox", { name: "Caractère de Marceau" });
    const zedOriginal = (zed as HTMLTextAreaElement).value;
    expect(zedOriginal).toContain("silence");
    await userEvent.clear(zed);
    await userEvent.type(zed, "Une phrase.");
    await userEvent.clear(marceau);
    await userEvent.type(marceau, "Prends le contre-pied.");
    expect(zed).toHaveValue("Une phrase.");
    await userEvent.click(canvas.getByRole("button", { name: "Rétablir le caractère de Zed" }));
    expect(zed).toHaveValue(zedOriginal);
    expect(marceau).toHaveValue("Prends le contre-pied.");
    await userEvent.click(canvas.getByText("Caractère du DJ"));
    await choose("Contexte de l’essai", "Lecture en cours");
    expect(canvas.getByText("En cours : Signal 87 — Quartz Parade")).toBeVisible();
    const listener = canvas.getByRole("textbox", { name: "Votre message au DJ (facultatif)" });
    await userEvent.type(listener, "Pourquoi Lignes de fuite ?");
    await userEvent.click(generate);
    expect(listener).toHaveValue("");
    expect(script).toHaveValue(
      "Vous — Pourquoi Lignes de fuite ?\nZed — Tu voulais une sortie.\nMarceau — Une sortie ? J’avais demandé un rappel ! Bon, va pour Lignes de fuite.",
    );
    expect(script.scrollHeight).toBeLessThanOrEqual(script.clientHeight + 1);
    const settings = canvas.getByRole("heading", { name: "Personnage et programmation" });
    const test = canvas.getByRole("heading", { name: "Tester le DJ" });
    if (canvasElement.querySelector(".dj-layout")!.clientWidth >= 860) {
      expect(
        Math.abs(test.getBoundingClientRect().top - settings.getBoundingClientRect().top),
      ).toBeLessThan(2);
    } else {
      expect(test.getBoundingClientRect().top).toBeGreaterThan(
        settings.getBoundingClientRect().bottom,
      );
    }
    for (const card of canvasElement.querySelectorAll<HTMLElement>(".dj-settings")) {
      expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth + 1);
    }
    canvasElement.dataset.djChecked = "passed";
  },
};

export const Disconnected: Story = {
  args: { model: undefined, queue: undefined },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    expect(
      canvas.getByRole("link", { name: "Configurer un modèle dans l’onglet IA" }),
    ).toHaveAttribute("href", "#/settings/ai");
    expect(canvas.getByRole("button", { name: "Générer le texte" })).toBeDisabled();
    expect(canvas.getByRole("button", { name: "Enregistrer" })).toBeEnabled();
    expect(canvas.getByText("Exemple de ton")).toBeVisible();
    canvasElement.dataset.djChecked = "passed";
  },
};
