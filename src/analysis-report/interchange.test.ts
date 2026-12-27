import { expect, it } from "vitest";
import report from "../../docs/components/fixtures/analysis-results.json";
import { analysisModel, parseAnalysisDocument } from "./model";

// The fixture combines a current full result with a #23 selection for the same
// 48 kHz stereo signal. Its impulse and muted channel start at frames 156000 and 314400.
it("reads retained measurements and exact event coordinates through both report entry points", () => {
  const downloaded = parseAnalysisDocument(JSON.stringify(report));
  for (const [index, source_data] of report.report.files.entries()) {
    const partial = "analyses_run" in source_data;
    for (const row of [downloaded[index], { source: "flaccompagnon", source_data, stale: false }]) {
      const result = analysisModel(row);
      expect(result.gauges.find((gauge) => gauge.unit === "LUFS")?.value).toBe(-21.537266);
      expect(result.gauges.find((gauge) => gauge.unit === "dBTP")?.value).toBe(
        partial ? undefined : -3.074442,
      );
      expect(result.coverage).toEqual(partial ? ["loudness", "clicks", "dropouts"] : undefined);
      expect(result.md5State).toBe(partial ? "" : "Match");
      expect(result.clipped).toBe(partial ? undefined : false);
      expect(result.eventCount).toBe(2);
      expect(result.events).toEqual([
        { start: 156000 / 48000, duration: 0.000020833, channel: 1, kind: "Clic" },
        { start: 314400 / 48000, duration: 1440 / 48000, channel: 2, kind: "Coupure" },
      ]);
      if (!partial) {
        expect(result.data.rms_dbfs).toBe(-23.783731);
        expect(result.data.crest_factor_db).toBe(20.70929);
        expect(result.data.spectral_rolloff_85_hz).toBe(322.265625);
      }
    }
  }
});
