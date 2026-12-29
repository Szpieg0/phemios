import { t } from "../i18n";
import { validCollectionName } from "../navigation/collection-menu";
import { validSearchInput } from "./search-input";

function object(raw: string): Record<string, unknown> {
  const clean = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  try {
    const json: unknown = JSON.parse(clean);
    if (json && typeof json === "object" && !Array.isArray(json))
      return json as Record<string, unknown>;
  } catch {
    // An unstructured answer is not a draft.
  }
  throw Error(t("Réponse IA inexploitable."));
}

/** Only an editable name and a query may be proposed. Aède still validates the query. */
export function collectionSuggestion(raw: string) {
  const { name, expression } = object(raw);
  if (typeof name !== "string" || typeof expression !== "string")
    throw Error(t("Réponse IA inexploitable."));
  const cleanName = name.trim(),
    query = expression
      .trim()
      .replace(/^aede:/, "")
      .trim();
  if (
    !validCollectionName(cleanName) ||
    /\p{Cc}/u.test(cleanName) ||
    !query ||
    new TextEncoder().encode(query).length > 8192 ||
    /[\r\n]/.test(query) ||
    !validSearchInput(`aede:${query}`)
  )
    throw Error(t("L’IA n’a pas proposé de règle de collection utilisable."));
  return { name: cleanName, expression: query };
}

/** AI suggestions cannot clear a field, address arbitrary tags, or contain hidden controls. */
export const assistantTagFields = [
  "title",
  "artist",
  "album",
  "album_artist",
  "composer",
  "year",
  "genre",
  "disc",
  "track",
] as const;

function validPosition(value: string) {
  const match = /^([1-9]\d{0,3})(?:\/([1-9]\d{0,3}))?$/.exec(value);
  return !!match && (!match[2] || Number(match[1]) <= Number(match[2]));
}

export function tagSuggestion(raw: string) {
  const { fields } = object(raw);
  if (!fields || typeof fields !== "object" || Array.isArray(fields))
    throw Error(t("Réponse IA inexploitable."));
  const edits: { field: string; values: string[] }[] = [];
  for (const [field, values] of Object.entries(fields)) {
    if (
      !assistantTagFields.some((key) => key === field) ||
      !Array.isArray(values) ||
      !values.length ||
      values.length > 8 ||
      !values.every(
        (value) =>
          typeof value === "string" &&
          !!value.trim() &&
          value.length <= 256 &&
          !/\p{Cc}/u.test(value),
      )
    )
      throw Error(t("La proposition IA contient des tags invalides."));
    const cleaned = values.map((value: string) => value.trim());
    if (
      (field === "year" && (cleaned.length !== 1 || !/^[1-9]\d{3}$/.test(cleaned[0]!))) ||
      ((field === "track" || field === "disc") &&
        (cleaned.length !== 1 || !validPosition(cleaned[0]!)))
    )
      throw Error(t("La proposition IA contient des tags invalides."));
    edits.push({ field, values: cleaned });
  }
  return edits;
}
