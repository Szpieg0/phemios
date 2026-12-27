import { createEffect, createSignal, on, onCleanup, Show } from "solid-js";
import { suggestWithAssistant } from "../platform/desktop";
import { t } from "../i18n";
import { createAssistantConfiguration } from "../library/assistant";
import { collectionSuggestion } from "../library/assistant-proposal";
import { projectRule } from "../library/query-editor";
import type { AccountSession } from "../library/server";
import type { SourceId } from "../library/sources";
import { ActionButton } from "./ActionButton";
import { Feedback } from "./Feedback";

/** Propose and preview a rule before handing it to the ordinary collection draft. */
export function CollectionAssistant(props: {
  source: SourceId;
  owner: AccountSession;
  current: () => boolean;
  onApply: (value: ReturnType<typeof collectionSuggestion>) => void;
}) {
  const configuration = createAssistantConfiguration();
  const [description, setDescription] = createSignal("");
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal("");
  const [draft, setDraft] = createSignal<ReturnType<typeof collectionSuggestion>>();
  let alive = true;
  onCleanup(() => {
    alive = false;
  });
  const connection = () => configuration()?.config;
  createEffect(
    on(
      connection,
      () => {
        setDraft(undefined);
        setError("");
      },
      { defer: true },
    ),
  );
  const available = () => alive && props.current() && !!connection() && !configuration.loading;
  async function propose() {
    if (!available() || busy() || !description().trim()) return;
    const provider = connection();
    const current = () => available() && connection() === provider;
    const input = description().trim();
    setBusy(true);
    setError("");
    setDraft(undefined);
    try {
      const proposed = collectionSuggestion(
        await suggestWithAssistant(
          { kind: "collection", description: input },
          props.source,
          props.owner,
        ),
      );
      if (!current()) return;
      const rule = await projectRule(
        { expression: proposed.expression },
        props.source,
        props.owner,
        current,
      );
      if (rule && current()) setDraft({ name: proposed.name, expression: rule.expression });
    } catch (failure) {
      if (current()) setError(t(failure instanceof Error ? failure.message : String(failure)));
    } finally {
      if (alive) setBusy(false);
    }
  }
  return (
    <Show when={configuration()?.config && props.current()}>
      <details class="assistant-proposal">
        <summary>{t("Créer une règle avec l’IA")}</summary>
        <label>
          {t("Décrivez la collection à créer")}
          <input
            value={description()}
            maxLength={500}
            disabled={busy()}
            placeholder={t("Par exemple, du metal des années 1990")}
            onInput={(event) => {
              setDescription(event.currentTarget.value);
              setDraft(undefined);
              setError("");
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.isComposing) {
                event.preventDefault();
                void propose();
              }
            }}
          />
        </label>
        <Show when={configuration()?.config?.mode === "cloud"}>
          <small>{t("La description est envoyée au fournisseur IA configuré.")}</small>
        </Show>
        <ActionButton
          type="button"
          icon="sparkles"
          disabled={!available() || busy() || !description().trim()}
          busy={busy()}
          onClick={() => void propose()}
        >
          {t("Proposer une règle")}
        </ActionButton>
        <Show when={draft()}>
          {(proposed) => (
            <>
              <dl>
                <dt>{t("Nom de la collection")}</dt>
                <dd>{proposed().name}</dd>
                <dt>{t("Règle Aède")}</dt>
                <dd>{proposed().expression}</dd>
              </dl>
              <ActionButton
                type="button"
                onClick={() => {
                  if (!available()) return;
                  props.onApply(proposed());
                  setDraft(undefined);
                }}
              >
                {t("Utiliser ce brouillon")}
              </ActionButton>
            </>
          )}
        </Show>
        <Feedback persistent error message={error()} />
      </details>
    </Show>
  );
}
