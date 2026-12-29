import { t } from "../i18n";
/** Explicit partial coverage overrides placeholder defaults retained by FlacCompagnon. */
export function selectedMeasurements(input: Record<string, unknown>): Record<string, unknown> {
  const names = input.analyses_run;
  // Older decoders could serialize an empty counter block before any sample was read.
  const clip = input.clipping as Record<string, unknown> | null;
  const empty =
    clip?.clipped === false &&
    clip.peak === 0 &&
    clip.clip_events === 0 &&
    clip.clipped_samples === 0 &&
    clip.peak_dbfs == null &&
    clip.true_peak_dbtp == null &&
    input.pcm_range == null &&
    (input.detections as { summary?: unknown } | null)?.summary !== "Digital silence";
  if (empty) input = { ...input, clipping: {} };
  if (names === null || names === undefined) return input;
  if (
    !Array.isArray(names) ||
    names.length > 64 ||
    names.some((name) => typeof name !== "string" || name.length > 64)
  )
    throw new Error(t("Couverture FlacCompagnon invalide."));
  const data = { ...input };
  const groups: Record<string, string[]> = {
    authenticity: ["detections", "lattice_score"],
    "bit-depth": ["real_bit_depth", "bit_depth_evidence"],
    spectrum: [
      "cutoff_hz",
      "cutoff_ratio",
      "spectral_rolloff_85_hz",
      "band_edge",
      "bitrate_estimate",
      "lossy_bandwidth_hint",
      "lossy_bandwidth_checked",
    ],
    stereo: ["fake_stereo", "stereo_balance", "stereo_side_mid", "stereo_mid_side_energy"],
    phase: ["phase_correlation", "phase_inverted", "local_phase"],
    "hf-stereo": ["high_frequency_stereo"],
    "dc-offset": ["dc_offset"],
    clipping: ["clipping", "pcm_range", "peak_dbfs", "true_peak_dbtp"],
    dynamics: ["dr_db", "rms_dbfs", "crest_factor_db"],
    "noise-floor": ["noise_floor"],
    // album_loudness comes from a distinct, whole-programme measurement.
    loudness: ["integrated_lufs", "loudness_peaks", "loudness_range_lu"],
    "flac-md5": ["flac_md5"],
    fingerprints: ["file_md5", "file_crc32"],
  };
  for (const [group, fields] of Object.entries(groups))
    if (!names.includes(group)) for (const field of fields) data[field] = null;
  if (
    data.discontinuities &&
    typeof data.discontinuities === "object" &&
    !Array.isArray(data.discontinuities)
  ) {
    const discontinuities = { ...data.discontinuities };
    for (const group of ["clicks", "dropouts"])
      if (!names.includes(group)) Object.assign(discontinuities, { [group]: null });
    data.discontinuities = discontinuities;
  }
  return data;
}
