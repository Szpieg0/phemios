import { createSignal } from "solid-js";
import { AnalysisListeningView } from "../../../src/components/AnalysisListeningView";
import { waveformPath } from "../../../src/library/waveform";
import nativeSpectrum from "../fixtures/analysis-preview.png";
import envelope from "../fixtures/analysis-waveform.json";
import { expect, userEvent, within } from "storybook/test";
import { AnalysisDocument } from "../../../src/analysis-report/AnalysisDocument";
import { parseAnalysisDocument } from "../../../src/analysis-report/model";
import { FlacResults } from "../../../src/components/FlacResults";
import report from "../fixtures/analysis-results.json";
import type { Meta, StoryObj } from "storybook-solidjs-vite";
import { AnalysisCharts } from "../../../src/components/AnalysisCharts";
const meta = {
  title: "Data/AnalysisCharts",
  component: AnalysisCharts,
  args: {
    analysis: {
      source: "flaccompagnon",
      stale: false,
      source_data: {
        sample_rate: 44100,
        duration_secs: 200,
        integrated_lufs: -14,
        dr_db: 8,
        declared_bits: 24,
        real_bit_depth: 16,
        clipping: { peak_dbfs: -1, true_peak_dbtp: 0.2 },
      },
    },
  },

  parameters: {
    docs: {
      description: {
        component:
          "Actual presentation component with fictional values; no account or native action.",
      },
    },
  },
} satisfies Meta<typeof AnalysisCharts>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Default: Story = {};
export const Partial: Story = {
  args: { analysis: { source: "flaccompagnon", stale: true, source_data: { dr_db: 9 } } },
};
export const Invalid: Story = {
  args: { analysis: { source: "flaccompagnon", source_data: { phase_correlation: 2 } } },
};

/** Actual exports of an injected stereo test signal after Aède storage and scoped download. */
export const SharedResults: Story = {
  render: () => (
    <AnalysisDocument results={FlacResults} files={parseAnalysisDocument(JSON.stringify(report))} />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const panel = () => canvasElement.querySelector<HTMLElement>(".inspect-results")!;
    expect(panel()).toHaveTextContent("-23.78 dBFS");
    expect(panel()).toHaveTextContent("-3.07 dBTP");
    expect(panel().scrollWidth).toBeLessThanOrEqual(panel().clientWidth + 1);
    await userEvent.click(canvas.getByRole("button", { name: /Partiel/ }));
    expect(panel()).not.toHaveTextContent("-3.07 dBTP");
    expect(panel()).toHaveTextContent("-21.5 LUFS");
    await userEvent.click(within(panel()).getByText("Résultats d’analyse complets"));
    expect(within(panel()).getByText("Contrôles sans résultat")).toBeVisible();
    expect(within(panel()).getByText("Signature MD5 du FLAC")).toBeVisible();
    expect(panel().scrollWidth).toBeLessThanOrEqual(panel().clientWidth + 1);
    const dropout = canvas.getByRole("button", { name: /Coupure.*6,55/ });
    await userEvent.click(dropout);
    expect(canvas.getByRole("status")).toHaveTextContent("0,03 s · Canal 2");
    await userEvent.click(canvas.getByRole("button", { name: /Complet/ }));
    expect(panel()).toHaveTextContent("-3.07 dBTP");
    expect(panel()).not.toHaveTextContent("Non sélectionné pour cette analyse.");
    expect(canvas.getByRole("status")).toBeEmptyDOMElement();
    await userEvent.click(canvas.getByRole("button", { name: "Tout replier" }));
    expect(canvasElement.querySelectorAll("details[open]")).toHaveLength(0);
    canvasElement.dataset.sharedAnalysis = "passed";
  },
};

/** Fixture-only player and recorded image. No media or native requests in Storybook. */
function ListeningFixture(props: { stale: boolean }) {
  const [plays, setPlays] = createSignal(0);
  const path = waveformPath(envelope);
  return (
    <div data-plays={plays()}>
      <AnalysisCharts
        analysis={{
          source: "flaccompagnon",
          stale: props.stale,
          source_data: report.report.files[1],
        }}
        listening={{
          busy: false,
          play: () => setPlays((n) => n + 1),
          view: (cue) => (
            <AnalysisListeningView
              duration={cue.duration}
              start={cue.event.start}
              position={cue.event.start - 2}
              path={path}
              failed={false}
            >
              <img src={nativeSpectrum} alt="Spectrogramme de test" />
            </AnalysisListeningView>
          ),
        }}
      />
    </div>
  );
}

export const Listening: Story = {
  render: () => <ListeningFixture stale={false} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const click = canvas.getByRole("button", { name: /Écouter Clic.*3,25/ });
    const dropout = canvas.getByRole("button", { name: /Écouter Coupure.*6,55/ });
    expect(canvas.queryByRole("img", { name: "Forme d’onde" })).toBeNull();
    await userEvent.click(click);
    expect(canvas.getByRole("img", { name: "Forme d’onde" })).toBeVisible();
    const spectrum = canvas.getByRole("img", { name: "Spectrogramme de test" });
    expect(spectrum).toBeVisible();
    await userEvent.click(click);
    expect(canvasElement.querySelector("[data-plays]")).toHaveAttribute("data-plays", "2");
    (dropout as unknown as SVGElement).focus();
    await userEvent.keyboard("{Enter}");
    expect(canvas.getByRole("status")).toHaveTextContent("6,55 s");
    expect(Number(canvasElement.querySelector(".analysis-defect")?.getAttribute("x1"))).toBeCloseTo(
      6550 / 12,
    );
    expect(canvas.getByRole("img", { name: "Spectrogramme de test" })).toBe(spectrum);
    await userEvent.keyboard("{Escape}");
    expect(canvas.queryByRole("img", { name: "Forme d’onde" })).toBeNull();
    await userEvent.keyboard(" ");
    expect(canvasElement.querySelector("[data-plays]")).toHaveAttribute("data-plays", "4");
    expect(canvas.getByRole("img", { name: "Forme d’onde" })).toBeVisible();
    const body = canvasElement.querySelector<HTMLElement>(".analysis-listening")!;
    expect(body.scrollWidth).toBeLessThanOrEqual(body.clientWidth + 1);
    canvasElement.dataset.listening = "passed";
  },
};
export const StaleMarkers: Story = {
  render: () => <ListeningFixture stale />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole("button", { name: /Coupure.*6,55/ }));
    expect(canvasElement.querySelector("[data-plays]")).toHaveAttribute("data-plays", "0");
    expect(canvas.getByRole("status")).toHaveTextContent("6,55 s");
    expect(canvas.queryByRole("img", { name: "Forme d’onde" })).toBeNull();
    canvasElement.dataset.staleMarkers = "passed";
  },
};
