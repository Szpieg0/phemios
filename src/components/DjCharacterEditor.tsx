import { For } from "solid-js";
import defaults from "../../core/src/dj_profiles.json";
import {
  characters,
  profileLimit,
  type DjCharacter,
  type DjProfiles,
  type DjSettings,
} from "../dj/settings";
import { locale, t } from "../i18n";
import { ActionButton } from "./ActionButton";

/** Edit either active host independently, keeping factory copy out of stored preferences. */
export function DjCharacterEditor(props: {
  value: DjSettings;
  busy: boolean;
  onChange: (profiles: DjProfiles) => void;
}) {
  const active = () =>
    props.value.partner ? [props.value.character, props.value.partner] : [props.value.character];

  function change(id: DjCharacter, text?: string) {
    const profiles = { ...props.value.profiles };
    if (text === undefined || text === defaults[id][locale()]) delete profiles[id];
    else profiles[id] = text;
    props.onChange(profiles);
  }

  return (
    <details class="dj-profile">
      <summary>{t("Caractère du DJ")}</summary>
      <p class="muted">
        {t(
          "Décrivez son attitude, son humour et sa façon de répondre. Testez vos changements avant de les enregistrer sur cet appareil.",
        )}
      </p>
      <For each={active()}>
        {(id) => {
          const name = () => t(characters[id]).split(" · ")[0]!;
          const label = () =>
            name().startsWith("Le ")
              ? t("Caractère du {0}", name().slice(3))
              : t("Caractère de {0}", name());
          const resetLabel = () =>
            name().startsWith("Le ")
              ? t("Rétablir le caractère du {0}", name().slice(3))
              : t("Rétablir le caractère de {0}", name());
          return (
            <div>
              <label class="dj-text">
                {label()}
                <textarea
                  rows={7}
                  maxLength={profileLimit}
                  disabled={props.busy}
                  value={props.value.profiles[id] ?? defaults[id][locale()]}
                  onInput={(event) => change(id, event.currentTarget.value.replaceAll("\t", " "))}
                  onBlur={(event) => {
                    if (!event.currentTarget.value.trim()) change(id);
                  }}
                />
              </label>
              <ActionButton
                class="profile-reset"
                type="button"
                disabled={props.busy || props.value.profiles[id] === undefined}
                onClick={() => change(id)}
              >
                {resetLabel()}
              </ActionButton>
            </div>
          );
        }}
      </For>
    </details>
  );
}
