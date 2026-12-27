// The desktop consumes the same Solid sources as FlacCompagnon's inspector.
// Only this explicit refresh needs an adjacent checkout.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const target = join(root, "vendor/flaccompagnon-analysis");
const check = process.argv[2] === "--check";
if (!check && process.argv[2] !== "--sync") throw new Error("Specify --check or --sync.");
const source = check ? target : resolve(root, "../FlacCompagnon");
const files = [
  "LICENSE",
  "src/types.ts",
  "src/spectrogramColors.ts",
  "src/format.ts",
  "src/bitrateEstimate.ts",
  "src/albumEvidence.ts",
  "src/preferences/checkCatalog.ts",
  ...["coverage", "evidence", "geometry", "model", "qualityEvidence", "translation"].map(
    (name) => "src/inspection/" + name + ".ts",
  ),
  ...["AnalysisResults", "AnalysisMetrics", "TrackSummary", "SummaryCard", "SourceQuality"].flatMap(
    (name) => ["tsx", "css"].map((ext) => "src/inspection/" + name + "." + ext),
  ),
];
const hashes = {};
for (const path of files) {
  const contents = readFileSync(join(source, path));
  hashes[path] = createHash("sha256").update(contents).digest("hex");
  if (!check) {
    mkdirSync(dirname(join(target, path)), { recursive: true });
    writeFileSync(join(target, path), contents);
  }
}
const manifest = join(target, "source.json");
const provenance =
  JSON.stringify(
    {
      repository: "https://github.com/craft-and-code/FlacCompagnon",
      license: "MIT",
      sha256: hashes,
    },
    null,
    2,
  ) + "\n";
if (!check) writeFileSync(manifest, provenance);
else if (readFileSync(manifest, "utf8") !== provenance)
  throw new Error(
    "Shared FlacCompagnon sources changed. Review the upstream files and sync again.",
  );
