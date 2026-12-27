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
