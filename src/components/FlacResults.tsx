import { createMemo, Show } from "solid-js";
import { AnalysisResults } from "../../vendor/flaccompagnon-analysis/src/inspection/AnalysisResults";
import { Language } from "../../vendor/flaccompagnon-analysis/src/inspection/translation";
import { bitrateEstimateView } from "../../vendor/flaccompagnon-analysis/src/bitrateEstimate";
import { albumLoudnessByPath } from "../../vendor/flaccompagnon-analysis/src/albumEvidence";
import type { Track } from "../../vendor/flaccompagnon-analysis/src/inspection/evidence";
import type { ResultsProps } from "../analysis-report/AnalysisCoverage";
import "./FlacResults.css";

/** Render only retained evidence. Never open a path from an imported report. */
export function FlacResults(props: ResultsProps) {
  const track = createMemo(() => {
    const model = props.data;
    const raw = model.data;
    return {
      ...raw,
      file_name: model.filename,
      error: model.error || null,
      format: model.format,
      codec: model.codec || null,
      // Old reports also used the strings "none", "suspected" and "detected".
      detections: raw.detections
        ? {
            ...raw.detections,
            transcoding: model.checks.find((check) => check.key === "transcoding")?.value === true,
          }
        : undefined,
    } as Track;
  });
  const estimate = createMemo(() => bitrateEstimateView(track()));
  const album = createMemo(() => albumLoudnessByPath([track()]).get(track().path ?? ""));
  const english = () => props.locale.startsWith("en");
  return (
    <section class="far-results">
      <Show when={english() ? "en" : "fr"} keyed>
        {(language) => (
          <Language.Provider value={(en, fr) => (language === "en" ? en : fr)}>
            <AnalysisResults
              track={track()}
              reportOpen={props.open}
              onReportToggle={props.onChange}
            >
              <dl class="far-source-levels">
                <dt>{language === "en" ? "Bitrate" : "Débit"}</dt>
                <dd>{props.data.bitrate ? props.data.bitrate + " kbps" : "—"}</dd>
                <dt>{language === "en" ? "Estimated bitrate" : "Débit estimé"}</dt>
                <dd
                  title={
                    language === "en"
                      ? estimate().tip
                      : estimate().tone === "warn"
                        ? "La bande passante suggère un débit inférieur. Cet indice seul ne prouve pas une conversion avec pertes."
                        : estimate().text === "—"
                          ? "Aucune estimation disponible."
                          : "Estimation issue du rapport. Elle peut reprendre le débit affiché sans mesure indépendante."
                  }
                  classList={{ "far-warning": estimate().tone === "warn" }}
                >
                  {estimate().text}
                </dd>
                <Show when={album()}>
                  {(level) => (
                    <>
                      <dt>{language === "en" ? "Album loudness" : "Sonie de l’album"}</dt>
                      <dd>
                        {level().lufs.toLocaleString(props.locale)} LUFS
                        {level().historical &&
                          (language === "en" ? " (historical)" : " (historique)")}
                      </dd>
                    </>
                  )}
                </Show>
              </dl>
              {props.children}
            </AnalysisResults>
          </Language.Provider>
        )}
      </Show>
    </section>
  );
}
