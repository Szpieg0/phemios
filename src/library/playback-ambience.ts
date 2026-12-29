import { createSignal } from "solid-js";
import { t } from "../i18n";
import { playbackControl } from "../platform/desktop";
import { createAudioSettingQueue } from "./audio-setting-queue";

export type Ambience = { kind: "off" | "vinyl" | "fm"; intensity: number };
const storageKey = "phemios.ambience.v1";
const defaults: Ambience = { kind: "off", intensity: 40 };

function valid(value: Ambience) {
  return (
    !!value &&
    ["off", "vinyl", "fm"].includes(value.kind) &&
    Number.isInteger(value.intensity) &&
    value.intensity >= 0 &&
    value.intensity <= 100
  );
}

/** One device-local selection, independent of catalogue accounts and portable DSP profiles. */
export function createPlaybackAmbience() {
  const [value, setValue] = createSignal(defaults);
  const [error, setError] = createSignal("");
  let applied = defaults;
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw !== null) {
      const saved = JSON.parse(raw) as Ambience;
      if (!valid(saved)) throw Error();
      setValue({ kind: saved.kind, intensity: saved.intensity });
    }
  } catch {
    setError(t("Impossible de lire l’ambiance enregistrée."));
  }

  const write = createAudioSettingQueue<{ next: Ambience; save: boolean }>(
    () => ({ lifetime: 0, profile: defaults }),
    async ({ next, save }, _current, pending) => {
      try {
        await playbackControl("ambience", next);
      } catch {
        if (!pending()) {
          setValue(applied);
          setError(t("Impossible d’appliquer l’ambiance sonore."));
        }
        return;
      }
      applied = next;
      setError("");
      if (save) {
        try {
          localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
          setError(t("Ambiance appliquée mais non mémorisée sur cet appareil."));
        }
      }
    },
  );

  return {
    value,
    error,
    async choose(next: Ambience) {
      if (!valid(next)) {
        setError(t("Ambiance sonore invalide."));
        return;
      }
      setValue(next);
      await write({ next, save: true });
    },
    /** Restore before the first local stream. Optional effects must never prevent playback. */
    async prepare() {
      await write.settled();
      const next = value();
      if (next.kind !== "off" && next !== applied) await write({ next, save: false });
    },
  };
}
