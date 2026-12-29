import { For, Show, createEffect, createSignal, createUniqueId, onCleanup } from "solid-js";
import { t } from "../i18n";
import type { Ambience } from "../library/playback-ambience";
import { Icon } from "./Icon";
import { ActionButton } from "./ActionButton";
import "./PlaybackAmbience.css";

/** Local catalogue playback only. The trigger stays available when DSP needs enabling. */
export function PlaybackAmbience(props: {
  value: Ambience;
  available: boolean;
  canActivate: boolean;
  busy: boolean;
  error: string;
  onChange: (value: Ambience) => void;
  onActivate: () => void;
}) {
  const [open, setOpen] = createSignal(false);
  const id = createUniqueId();
  const options = [
    { kind: "off", label: "Aucune", icon: "circle" },
    { kind: "vinyl", label: "Vinyle", icon: "disc" },
    { kind: "fm", label: "Radio FM", icon: "radio" },
  ] as const;
  const active = () => props.available && props.value.kind !== "off" && props.value.intensity > 0;
  let root!: HTMLDivElement, trigger!: HTMLButtonElement;
  function close() {
    setOpen(false);
    trigger.focus({ preventScroll: true });
  }
  createEffect(() => {
    if (!open()) return;
    const dismiss = (event: Event) => {
      if (!root.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close();
      }
    };
    document.addEventListener("pointerdown", dismiss, true);
    document.addEventListener("focusin", dismiss);
    document.addEventListener("keydown", escape, true);
    onCleanup(() => {
      document.removeEventListener("pointerdown", dismiss, true);
      document.removeEventListener("focusin", dismiss);
      document.removeEventListener("keydown", escape, true);
    });
  });
  return (
    <div
      class="ambience-control"
      ref={(element) => {
        root = element;
      }}
    >
      <button
        ref={(element) => {
          trigger = element;
        }}
        type="button"
        class="icon-button quiet"
        classList={{ "ambience-active": active() }}
        title={
          active()
            ? t(
                "Ambiances sonores · {0} · {1} %",
                t(props.value.kind === "vinyl" ? "Vinyle" : "Radio FM"),
                props.value.intensity,
              )
            : t("Ambiances sonores")
        }
        aria-label={t("Ambiances sonores")}
        aria-expanded={open()}
        aria-controls={open() ? id : undefined}
        onClick={() => setOpen(!open())}
      >
        <Icon name="ambience" />
      </button>
      <Show when={open()}>
        <section id={id} class="ambience-panel" aria-label={t("Ambiances sonores")}>
          <div class="ambience-heading">
            <h2>{t("Ambiances sonores")}</h2>
            <button
              type="button"
              class="icon-button quiet icon-close"
              aria-label={t("Fermer")}
              title={t("Fermer")}
              onClick={close}
            >
              <Icon name="close" />
            </button>
          </div>
          <fieldset disabled={!props.available || props.busy} aria-label={t("Ambiances sonores")}>
            <For each={options}>
              {(option) => (
                <label>
                  <input
                    type="radio"
                    name={id}
                    value={option.kind}
                    checked={props.value.kind === option.kind}
                    onChange={() => props.onChange({ ...props.value, kind: option.kind })}
                  />
                  <Icon name={option.icon} />
                  {t(option.label)}
                </label>
              )}
            </For>
          </fieldset>
          <label class="ambience-level">
            <span>
              {t("Intensité")}
              <output>{props.value.intensity} %</output>
            </span>
            <input
              type="range"
              min="0"
              max="100"
              step="1"
              value={props.value.intensity}
              disabled={!props.available || props.busy || props.value.kind === "off"}
              aria-label={t("Intensité")}
              aria-valuetext={`${props.value.intensity} %`}
              onInput={(event) =>
                props.onChange({ ...props.value, intensity: event.currentTarget.valueAsNumber })
              }
            />
          </label>
          <Show when={!props.available}>
            <p class="muted">
              {t("Les ambiances s’appliquent aux pistes de la bibliothèque en mode DSP local.")}
            </p>
            <Show when={props.canActivate}>
              <ActionButton icon="dsp" disabled={props.busy} onClick={props.onActivate}>
                {t("Activer le mode DSP")}
              </ActionButton>
            </Show>
          </Show>
          <Show when={props.error}>
            <p role="alert">{props.error}</p>
          </Show>
        </section>
      </Show>
    </div>
  );
}
