import { createEffect, createMemo, createSignal, For, on, onCleanup, Show } from "solid-js";
import { ActionButton } from "../components/ActionButton";
import { Feedback } from "../components/Feedback";
import { t } from "../i18n";
import { createAssistantConfiguration } from "../library/assistant";
import { assistantTagFields, tagSuggestion } from "../library/assistant-proposal";
import { suggestWithAssistant } from "../platform/desktop";
import { columns, different } from "./model";
import type { createTagEditor } from "./controller";

type Proposal = ReturnType<typeof tagSuggestion>;

/** Review one selected file and retain any accepted changes in the normal tag draft. */
export function TagAssistant(props: { editor: ReturnType<typeof createTagEditor> }) {
  const editor = props.editor;
  const configuration = createAssistantConfiguration();
  const row = createMemo(() => {
    const selected = editor.selected();
    if (selected.length !== 1) return;
    return editor
      .rows()
      .find((item) => item.reference === selected[0] && !!item.snapshot.revision && !item.readOnly);
  });
  const [busy, setBusy] = createSignal(false);
  const [error, setError] = createSignal("");
  const [proposal, setProposal] = createSignal<Proposal>();
  let alive = true;
  onCleanup(() => {
    alive = false;
  });
  createEffect(
    on(
      [row, editor.identity, () => configuration()?.config],
      () => {
        setProposal(undefined);
        setError("");
      },
      { defer: true },
    ),
  );

  async function propose() {
    const candidate = row();
    const held = editor.identity();
    const model = configuration()?.config;
    if (
      !candidate ||
      !held.owner ||
      !editor.writable() ||
      !model ||
      configuration.loading ||
      busy()
    )
      return;
    const current = () =>
      alive &&
      row() === candidate &&
      editor.identity() === held &&
      configuration()?.config === model;
    setBusy(true);
    setError("");
    setProposal(undefined);
    try {
      const fields: Record<string, string[]> = {};
      for (const field of assistantTagFields) {
        const values = candidate.draft[field];
        if (
          values?.length &&
          values.length <= 8 &&
          values.every((value) => value.trim() && new TextEncoder().encode(value).length <= 256)
        )
          fields[field] = values;
      }
      const name = candidate.file_name.split(/[/\\]/).pop() || "Piste";
      const result = await suggestWithAssistant(
        { kind: "tags", name, fields },
        held.source,
        held.owner,
      );
      if (current()) {
        const changes = tagSuggestion(result).filter(
          (edit) =>
            (!candidate.draft[edit.field]?.length || Object.hasOwn(fields, edit.field)) &&
            different(candidate.draft[edit.field], edit.values),
        );
        setProposal(changes);
      }
    } catch (failure) {
      if (current()) setError(t(failure instanceof Error ? failure.message : String(failure)));
    } finally {
      if (alive) setBusy(false);
    }
  }

  return (
    <Show when={configuration()?.config}>
      <details class="assistant-proposal">
        <summary>{t("Vérifier ou compléter les tags avec l’IA")}</summary>
        <Show when={!row()}>
          <small>{t("Sélectionnez un seul fichier modifiable.")}</small>
        </Show>
        <Show when={configuration()?.config?.mode === "cloud"}>
          <small>
            {t("Le nom du fichier et ses tags usuels sont envoyés au fournisseur IA configuré.")}
          </small>
        </Show>
        <ActionButton
          type="button"
          icon="sparkles"
          busy={busy()}
          disabled={busy() || configuration.loading || !row() || !editor.writable()}
          onClick={() => void propose()}
        >
          {t("Proposer des tags")}
        </ActionButton>
        <Show when={proposal()}>
          {(changes) => (
            <Show
              when={changes().length}
              fallback={<p>{t("L’IA ne propose aucune modification.")}</p>}
            >
              <dl>
                <For each={changes()}>
                  {(entry) => (
                    <>
                      <dt>
                        {t(columns.find(([field]) => field === entry.field)?.[1] ?? entry.field)}
                      </dt>
                      <dd>
                        {row()?.draft[entry.field]?.join(" · ") || "—"} → {entry.values.join(" · ")}
                      </dd>
                    </>
                  )}
                </For>
              </dl>
              <ActionButton
                type="button"
                disabled={configuration.loading || !editor.writable() || !row()}
                onClick={() => {
                  const candidate = row();
                  if (!candidate) return;
                  try {
                    editor.stage(
                      changes().map((entry) => ({ ...entry, reference: candidate.reference })),
                    );
                    setProposal(undefined);
                  } catch (failure) {
                    setError(t(failure instanceof Error ? failure.message : String(failure)));
                  }
                }}
              >
                {t("Appliquer au brouillon")}
              </ActionButton>
            </Show>
          )}
        </Show>
        <Feedback persistent error message={error()} />
      </details>
    </Show>
  );
}
