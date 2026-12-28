import { t } from "../i18n";
import { engineReference, referenceSource } from "./sources";

const linked = ["musician", "collaboration", "performer", "producer", "composer"] as const;
const similar = ["genre", "period", "sound", "label", "country", "instrument"] as const;
type Kind = (typeof linked)[number] | (typeof similar)[number];
export interface ArtistSuggestion {
  reference: string;
  name: string;
  release: string;
  title: string;
  year: number | null;
  album_count: number;
  cover_available: boolean;
  reasons: { kind: Kind; detail: string }[];
}
export interface ArtistSuggestions {
  linked: ArtistSuggestion[];
  similar: ArtistSuggestion[];
}
const object = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === "object" && !Array.isArray(value);
const text = (value: unknown): value is string => typeof value === "string" && !!value.trim();
const positive = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value > 0;
const invalid = () => Error(t("Suggestions Aède invalides."));

/** Both categories retain Aède's ranking and belong to the requested source and artist. */
export function parseArtistDiscovery(value: unknown, seed: string): ArtistSuggestions {
  const source = referenceSource(seed);
  const identity = (ref: string) => engineReference(ref, source);
  const valid = (ref: unknown, kind: string): ref is string =>
    text(ref) &&
    ref.startsWith(kind + ":") &&
    referenceSource(ref) === source &&
    !!identity(ref)
      .slice(kind.length + 1)
      .trim();
  if (
    !valid(seed, "artist") ||
    !object(value) ||
    !valid(value.reference, "artist") ||
    identity(value.reference) !== identity(seed)
  )
    throw invalid();
  const seen = new Set([identity(seed)]);
  function rows(input: unknown, allowed: readonly Kind[]): ArtistSuggestion[] {
    if (!Array.isArray(input) || input.length > 8) throw invalid();
    return input.map((row: unknown) => {
      if (
        !object(row) ||
        !valid(row.reference, "artist") ||
        !valid(row.release, "release") ||
        seen.has(identity(row.reference)) ||
        seen.has(identity(row.release)) ||
        !text(row.name) ||
        !text(row.title) ||
        !positive(row.album_count) ||
        (row.year !== null && !positive(row.year)) ||
        typeof row.cover_available !== "boolean" ||
        !Array.isArray(row.reasons) ||
        !row.reasons.length ||
        row.reasons.length > 3
      )
        throw invalid();
      seen.add(identity(row.reference));
      seen.add(identity(row.release));
      const reasons = row.reasons.map((item: unknown) => {
        if (!object(item) || typeof item.detail !== "string") throw invalid();
        const kind = allowed.find((key) => item.kind === key);
        if (
          !kind ||
          (!["collaboration", "period", "sound", "label"].includes(kind) && !text(item.detail))
        )
          throw invalid();
        return { kind, detail: item.detail };
      });
      return {
        reference: row.reference,
        release: row.release,
        name: row.name,
        title: row.title,
        year: row.year,
        album_count: row.album_count,
        cover_available: row.cover_available,
        reasons,
      };
    });
  }
  return { linked: rows(value.linked, linked), similar: rows(value.similar, similar) };
}
