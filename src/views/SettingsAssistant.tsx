import { createEffect, createSignal, onCleanup } from "solid-js";
import { AssistantSettingsView, type AssistantForm } from "../components/AssistantSettingsView";
import { announceAssistantConfiguration, createAssistantConfiguration } from "../library/assistant";
import { assistantConfiguration, testAssistant, type AssistantDraft } from "../platform/desktop";
import { t } from "../i18n";

const defaults = (mode: AssistantForm["mode"]): AssistantForm => ({
  mode,
  endpoint: mode === "local" ? "http://127.0.0.1:11434/v1" : "https://api.openai.com/v1",
  model: "",
  key: "",
});

/** Edit the device connection, with an explicit save and a metadata-free probe. */
export function SettingsAssistant() {
  const state = createAssistantConfiguration();
  const [value, setValue] = createSignal(defaults("local"));
  const [busy, setBusy] = createSignal<"test" | "save" | "remove">();
  const [message, setMessage] = createSignal("");
  const [error, setError] = createSignal("");
  let alive = true;
  onCleanup(() => {
    alive = false;
  });
  createEffect(() => {
    const saved = state()?.config;
    if (saved)
      setValue({ mode: saved.mode, endpoint: saved.endpoint, model: saved.model, key: "" });
  });
  function update(patch: Partial<AssistantForm>) {
    setValue((old) => ({ ...old, ...patch }));
    setMessage("");
    setError("");
  }
  async function run(action: "test" | "save" | "remove") {
    if (busy() || !state()?.supported) return;
    setBusy(action);
    setError("");
    setMessage("");
    const { mode, endpoint, model, key } = value();
    const draft: AssistantDraft = {
      mode,
      endpoint,
      model,
      ...(key.trim() ? { key: key.trim() } : {}),
    };
    try {
      if (action === "test") {
        await testAssistant(draft);
        if (alive) setMessage(t("Le modèle IA a répondu."));
      } else {
        const saved = await assistantConfiguration(
          action === "remove" ? undefined : draft,
          action === "remove",
        );
        if (alive) {
          setValue(
            saved
              ? { mode: saved.mode, endpoint: saved.endpoint, model: saved.model, key: "" }
              : defaults("local"),
          );
          setMessage(
            t(
              action === "remove"
                ? "Connexion IA supprimée."
                : "Configuration enregistrée sur cet appareil.",
            ),
          );
        }
        announceAssistantConfiguration();
      }
    } catch (failure) {
      if (alive) setError(t(failure instanceof Error ? failure.message : String(failure)));
    } finally {
      if (alive) setBusy(undefined);
    }
  }
  return (
    <AssistantSettingsView
      value={value()}
      supported={!!state()?.supported}
      loading={state.loading}
      busy={busy()}
      configured={!!state()?.config}
      retainsKey={(() => {
        const saved = state()?.config;
        return (
          !!saved?.hasKey &&
          saved.mode === value().mode &&
          saved.endpoint === value().endpoint.trim().replace(/\/+$/, "")
        );
      })()}
      message={message()}
      error={error() || state()?.error || ""}
      onChange={update}
      onMode={(mode) => update(defaults(mode))}
      onSave={() => void run("save")}
      onTest={() => void run("test")}
      onRemove={() => void run("remove")}
    />
  );
}
