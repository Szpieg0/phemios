import { For, Show } from "solid-js";
import {
  cadences,
  characters,
  lengths,
  placements,
  styles,
  topics,
  type DjSettings,
  type DjTopic,
} from "../dj/settings";
import { t } from "../i18n";
import { ActionButton } from "./ActionButton";
import { ChoiceSelect } from "./ChoiceSelect";
import { DjCharacterEditor } from "./DjCharacterEditor";
import { DjTestPanel, type DjTestProps } from "./DjTestPanel";
import { Feedback } from "./Feedback";

function DjChoice<T extends string>(props: {
  label: string;
  value: T;
  choices: Record<T, string>;
  onChange: (value: T) => void;
  disabled: boolean;
}) {
  return (
    <div class="dj-choice">
      <span>{props.label}</span>
      <ChoiceSelect
        label={props.label}
        value={props.value}
        disabled={props.disabled}
        options={(Object.keys(props.choices) as T[]).map((value) => ({
          value,
          label: t(props.choices[value]),
        }))}
        onChange={(value) => props.onChange(value as T)}
      />
    </div>
  );
}

const samples = {
  marceau:
    "J’avais promis une émission sans détour. Et là, tu me demandes Lignes de fuite. Bon, le détour est meilleur.",
  solange:
    "Tu sais, la petite lumière qui reste quand on éteint la radio ? J’ai envie de lui laisser encore un disque.",
  professor:
    "Une ligne de fuite, en dessin, ça sert à donner de la profondeur. J’allais sortir la règle. Tu préfères le disque, j’imagine.",
  kid: "Attends. Trois secondes. Tu paries que tu vas me demander de le remettre avant la fin ?",
  grumbler:
    "Encore celui-là ? Il faudrait quand même penser à varier un peu. Remonte le son, j’adore le début.",
  zed: "Tu veux la suite ? Moi aussi.",
} satisfies Record<DjSettings["character"], string>;

/** DJ preferences and text preview, without native or account access. */
export function DjSettingsView(
  props: DjTestProps & {
    message: string;
    storageError: string;
    onChange: (patch: Partial<DjSettings>) => void;
    onSave: () => void;
  },
) {
  const topicIds = Object.keys(topics) as DjTopic[];
  const partnerChoices = () => [
    { value: "solo", label: t("En solo") },
    ...Object.entries(characters)
      .filter(([id]) => id !== props.value.character)
      .map(([value, label]) => ({ value, label: t(label) })),
  ];
  return (
    <section class="settings-card dj-settings">
      <p class="eyebrow">{t("DJ en cours de développement")}</p>
      <p class="muted">
        {t(
          "Testez les textes en solo ou en duo. La voix et les interventions automatiques viendront ensuite.",
        )}
      </p>
      <div class="dj-layout">
        <div>
          <h2>{t("Personnage et programmation")}</h2>
          <div class="dj-options">
            <DjChoice
              label={t("Personnage")}
              choices={characters}
              value={props.value.character}
              disabled={props.busy}
              onChange={(character) => props.onChange({ character })}
            />
            <div class="dj-choice">
              <span>{t("Partenaire d’antenne")}</span>
              <ChoiceSelect
                label={t("Partenaire d’antenne")}
                value={props.value.partner ?? "solo"}
                disabled={props.busy}
                options={partnerChoices()}
                onChange={(id) =>
                  props.onChange({
                    partner: id === "solo" ? null : (id as DjSettings["character"]),
                  })
                }
              />
            </div>
            <DjChoice
              label={t("Couleur musicale")}
              choices={styles}
              value={props.value.style}
              disabled={props.busy}
              onChange={(style) => props.onChange({ style })}
            />
            <DjChoice
              label={t("Durée de parole")}
              choices={lengths}
              value={props.value.length}
              disabled={props.busy}
              onChange={(length) => props.onChange({ length })}
            />
            <DjChoice
              label={t("Placement de la voix")}
              choices={placements}
              value={props.value.placement}
              disabled={props.busy}
              onChange={(placement) => props.onChange({ placement })}
            />
            <DjChoice
              label={t("Fréquence des interventions")}
              choices={cadences}
              value={props.value.cadence}
              disabled={props.busy}
              onChange={(cadence) => props.onChange({ cadence })}
            />
          </div>
          <DjCharacterEditor
            value={props.value}
            busy={props.busy}
            onChange={(profiles) => props.onChange({ profiles })}
          />
          <Show when={!props.value.profiles[props.value.character]}>
            <p class="dj-sample">
              <span class="muted">{t("Exemple de ton")}</span>
              <q>{t(samples[props.value.character])}</q>
            </p>
          </Show>
          <fieldset class="dj-topics" disabled={props.busy}>
            <legend>{t("Sujets à aborder")}</legend>
            <div class="dj-options">
              <For each={topicIds}>
                {(id) => (
                  <label class="check">
                    <input
                      type="checkbox"
                      checked={props.value.topics.includes(id)}
                      onChange={(event) => {
                        const checked = event.currentTarget.checked;
                        props.onChange({
                          topics: checked
                            ? [...props.value.topics, id]
                            : props.value.topics.filter((topic) => topic !== id),
                        });
                      }}
                    />
                    <span>{t(topics[id])}</span>
                  </label>
                )}
              </For>
            </div>
          </fieldset>
          <ActionButton icon="check" disabled={props.busy} onClick={props.onSave}>
            {t("Enregistrer")}
          </ActionButton>
          <Feedback inline message={props.message} />
          <Feedback inline persistent error message={props.storageError} />
        </div>
        <DjTestPanel {...props} />
      </div>
    </section>
  );
}
