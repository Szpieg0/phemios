import { createMemo, onCleanup } from "solid-js";
import { t } from "../i18n";
import { requestAede } from "../platform/desktop";
import { referenceSource, type SourceId } from "./sources";
import type { AccountSession } from "./server";
import { parseWaveform } from "./waveform";
import { WaveformCache } from "./waveform-cache";

/** The player and analysis view share a single pending decode per recording. */
export function createCatalogWaveforms(
  session: (source: SourceId) => AccountSession | undefined,
  stamp: (source: SourceId) => string | number | undefined,
) {
  // A catalogue refresh or exact login replacement creates a separate cache lifetime.
  return createMemo(() => {
    const owners = {
      local: session("local"),
      server: session("server"),
      localStamp: stamp("local"),
      serverStamp: stamp("server"),
    };
    const held = new WaveformCache(async (reference) => {
      const source = referenceSource(reference),
        owner = owners[source];
      if (!owner) throw new Error(t("Connectez Aède pour calculer la forme d’onde."));
      return parseWaveform(
        await requestAede("/api/v1/waveform", { ref: reference }, "GET", null, source, owner),
        reference,
      );
    });
    onCleanup(() => held.retire());
    return held;
  });
}
