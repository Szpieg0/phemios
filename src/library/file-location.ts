import { t } from "../i18n";
import type { AccountSession } from "./server";
import { referenceSource } from "./sources";

/** A path on another computer means nothing here, and an auditor cannot use system actions. */
export function canRevealFile(input: {
  reference: string | null | undefined;
  session: AccountSession | undefined;
  capabilities: readonly string[] | undefined;
}): boolean {
  return (
    !!input.reference &&
    referenceSource(input.reference) === "local" &&
    !!input.session &&
    input.session.account.role !== "auditor" &&
    input.capabilities?.includes("library_folder_actions") === true
  );
}

/** Select a catalogue file in the system browser. Aède names it by an opaque selector; no path is sent. */
export async function revealFile(
  reference: string,
  host: {
    read: (path: string, query?: Record<string, string>) => Promise<unknown>;
    reveal: (id: string) => Promise<void>;
    current: () => boolean;
  },
): Promise<void> {
  const status = (await host.read("/api/v1/status")) as { capabilities?: unknown };
  if (!host.current()) return;
  if (
    !Array.isArray(status?.capabilities) ||
    !status.capabilities.includes("library_track_location_v1")
  )
    throw new Error(t("Mettez à jour Aède pour localiser ce fichier."));
  const location = (await host.read("/api/me/v1/folders", { ref: reference })) as { id?: unknown };
  if (!host.current()) return;
  if (typeof location?.id !== "string" || !location.id || location.id.length > 16384)
    throw new Error(t("Réponse de dossier incohérente."));
  await host.reveal(location.id);
}
