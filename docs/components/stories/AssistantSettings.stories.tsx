import { createSignal } from "solid-js";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { expect, userEvent, within } from "storybook/test";
import {
  AssistantSettingsView,
  type AssistantForm,
} from "../../../src/components/AssistantSettingsView";

const meta = {
  title: "Settings/Assistant",
  component: AssistantSettingsView,
  args: {
    value: {
      mode: "cloud",
      endpoint: "https://api.example.test/v1",
      model: "fictional-model",
      key: "",
    },
    configured: true,
    retainsKey: true,
    supported: true,
    loading: false,
    busy: undefined,
    error: "",
    message: "",
    onChange: () => {},
    onMode: () => {},
    onSave: () => {},
    onTest: () => {},
    onRemove: () => {},
  },
} satisfies Meta<typeof AssistantSettingsView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ChangeEndpoint: Story = {
  render: (args) => {
    const [value, setValue] = createSignal<AssistantForm>(args.value);
    const [tested, setTested] = createSignal(false);
    return (
      <div class="settings-page" style={{ padding: "16px", "max-width": "760px" }}>
        <AssistantSettingsView
          {...args}
          value={value()}
          retainsKey={value().endpoint === args.value.endpoint}
          onChange={(change) => setValue((old) => ({ ...old, ...change }))}
          onTest={() => setTested(true)}
        />
        <output data-test-status={tested() ? "passed" : "waiting"} />
      </div>
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const address = canvas.getByLabelText("Adresse de l’API compatible OpenAI");
    const key = canvas.getByLabelText("Clé API");
    const test = canvas.getByRole("button", { name: "Tester la connexion" });
    expect(canvas.getByText(/^Collections\. Proposer/)).toBeVisible();
    expect(canvas.getByText(/^Éditeur de tags\. Suggérer/)).toBeVisible();
    expect(
      canvas.getByText("L’horodatage automatique des paroles reste à intégrer."),
    ).toBeVisible();
    expect(key).toHaveValue("");
    expect(key).toHaveAttribute("type", "password");
    expect(test).toBeEnabled();
    await userEvent.clear(address);
    await userEvent.type(address, "https://other.example.test/v1");
    expect(test).toBeDisabled();
    await userEvent.type(key, "fictional-test-key");
    expect(test).toBeEnabled();
    await userEvent.click(test);
    expect(canvasElement.querySelector('[data-test-status="passed"]')).toBeInTheDocument();
    const card = canvasElement.querySelector<HTMLElement>(".assistant-settings")!;
    expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth + 1);
    canvasElement.dataset.assistantChecked = "passed";
  },
};
