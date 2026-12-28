import { Show } from "solid-js";
import { t } from "../i18n";
import { ActionButton } from "./ActionButton";
import { ChoiceSelect } from "./ChoiceSelect";
import { Feedback } from "./Feedback";

export type AssistantForm = {
  mode: "local" | "cloud";
  endpoint: string;
  model: string;
  key: string;
};

/** Device-local connection form. Provider credentials are never supplied as field values. */
export function AssistantSettingsView(props: {
  value: AssistantForm;
  supported: boolean;
  loading: boolean;
  busy: "test" | "save" | "remove" | undefined;
  configured: boolean;
  retainsKey: boolean;
  message: string;
  error: string;
  onChange: (value: Partial<AssistantForm>) => void;
  onMode: (mode: AssistantForm["mode"]) => void;
  onSave: () => void;
  onTest: () => void;
  onRemove: () => void;
}) {
  const disabled = () => !props.supported || props.loading || !!props.busy;
  const valid = () =>
    !!props.value.endpoint.trim() &&
    !!props.value.model.trim() &&
    (props.value.mode === "local" || props.retainsKey || !!props.value.key.trim());
  return (
    <section class="settings-card assistant-settings">
      <h2>{t("Intelligence artificielle")}</h2>
      <div class="assistant-uses">
        <p>
          {t(
            "Une fois la connexion enregistrée, vous pouvez demander à l’IA de préparer un brouillon.",
          )}
        </p>
        <ul>
          <li>
            {t(
              "Collections. Proposer un nom et une règle à partir d’une description, en mode Classique.",
            )}
          </li>
          <li>
            {t(
              "Éditeur de tags. Suggérer des corrections ou compléter les tags d’un fichier sélectionné.",
            )}
          </li>
          <li>{t("DJ. Tester une annonce ou dialoguer avec un ou deux DJ dans l’onglet DJ.")}</li>
        </ul>
        <p class="muted">{t("L’horodatage automatique des paroles reste à intégrer.")}</p>
      </div>
      <Show when={!props.loading && !props.supported && !props.error}>
        <p>{t("Les fonctions IA nécessitent une version compatible de l’application desktop.")}</p>
      </Show>
      <Show when={props.supported}>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (valid() && !disabled()) props.onSave();
          }}
        >
          <div class="assistant-provider">
            <span>{t("Fournisseur IA")}</span>
            <ChoiceSelect
              label={t("Fournisseur IA")}
              value={props.value.mode}
              disabled={disabled()}
              options={[
                { value: "local", label: t("Local") },
                { value: "cloud", label: t("Cloud") },
              ]}
              onChange={(mode) => props.onMode(mode === "cloud" ? "cloud" : "local")}
            />
          </div>
          <label>
            {t("Adresse de l’API compatible OpenAI")}
            <input
              type="url"
              required
              maxLength={1024}
              value={props.value.endpoint}
              disabled={disabled()}
              onInput={(event) => props.onChange({ endpoint: event.currentTarget.value })}
            />
          </label>
          <label>
            {t("Modèle IA")}
            <input
              required
              maxLength={256}
              placeholder={props.value.mode === "local" ? "llama3.2" : "gpt-4o-mini"}
              value={props.value.model}
              disabled={disabled()}
              onInput={(event) => props.onChange({ model: event.currentTarget.value })}
            />
          </label>
          <label>
            {t("Clé API")}
            <input
              type="password"
              maxLength={2048}
              autocomplete="off"
              spellcheck={false}
              placeholder={
                props.retainsKey
                  ? t("Clé enregistrée sur cet appareil")
                  : props.value.mode === "local"
                    ? t("Facultative")
                    : undefined
              }
              value={props.value.key}
              disabled={disabled()}
              onInput={(event) => props.onChange({ key: event.currentTarget.value })}
            />
          </label>
          <p class="muted">
            {props.value.mode === "local"
              ? t("Indiquez l’API d’un serveur sur cet appareil, par exemple Ollama ou LM Studio.")
              : t(
                  "Les demandes et les données de la sélection utilisée sont envoyées à ce fournisseur sur action explicite.",
                )}
          </p>
          <div class="annotation-edit-actions">
            <ActionButton
              type="submit"
              class="primary"
              icon="check"
              disabled={disabled() || !valid()}
              busy={props.busy === "save"}
            >
              {t("Enregistrer")}
            </ActionButton>
            <ActionButton
              type="button"
              disabled={disabled() || !valid()}
              busy={props.busy === "test"}
              onClick={props.onTest}
            >
              {t("Tester la connexion")}
            </ActionButton>
            <Show when={props.configured}>
              <ActionButton
                type="button"
                icon="trash"
                disabled={disabled()}
                busy={props.busy === "remove"}
                onClick={props.onRemove}
              >
                {t("Supprimer la connexion IA")}
              </ActionButton>
            </Show>
          </div>
        </form>
      </Show>
      <Feedback persistent message={props.message} />
      <Feedback persistent error message={props.error} />
    </section>
  );
}
