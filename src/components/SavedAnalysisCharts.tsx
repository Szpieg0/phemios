import { AnalysisListening } from "./AnalysisListening";
import type { EventListening } from "../analysis-report/EventTimeline";
import { useLibrary } from "../library/context";
import { listenToEvent } from "../library/analysis-listening";
import { referenceSource } from "../library/sources";
import type { JSX } from "solid-js";
import { createMemo, Show } from "solid-js";
import { createToolPreferences } from "../library/tool-preferences";
import { AnalysisCharts } from "./AnalysisCharts";
import { Feedback } from "./Feedback";
/** Account-owned expansion is synchronized by the existing preferences controller, outside the reusable report. */
export function SavedAnalysisCharts(props: {
  analysis: unknown;
  actions?: JSX.Element;
  reference: string;
  savedSpectrum: (() => JSX.Element) | undefined;
  onListen: () => void;
  onClose: () => void;
  active: boolean;
}) {
  const settings = createToolPreferences();
  const library = useLibrary(),
    player = library.player;
  const listening = createMemo<EventListening | undefined>(() => {
    const reference = props.reference;
    const owner = library.sessionFor(reference);
    void library.publicSnapshot(referenceSource(reference))?.scannedAt;
    if (!owner || !player.canStart(reference)) return;
    return {
      get busy() {
        return player.busy();
      },
      play(event) {
        if (owner !== library.sessionFor(reference) || reference !== props.reference) return;
        void listenToEvent(player, reference, event.start);
        props.onListen();
      },
      view: (cue) => (
        <Show when={props.active}>
          <AnalysisListening
            reference={reference}
            start={cue.event.start}
            duration={cue.duration}
            savedSpectrum={props.savedSpectrum}
            onClose={props.onClose}
          />
        </Show>
      ),
    };
  });
  return (
    <>
      <Show when={settings.error()}>
        <Feedback error persistent message={settings.error()} />
      </Show>
      <AnalysisCharts
        analysis={props.analysis}
        listening={listening()}
        actions={props.actions}
        sections={settings.value().analysisSections}
        onSectionsChange={(analysisSections) => settings.update({ analysisSections })}
      />
    </>
  );
}
