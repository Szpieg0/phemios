import { t } from "../i18n";
import { errorMessage } from "./aede-availability";

const transientRead = [
  "Aède est occupé. Réessayez dans quelques instants.",
  "Aède prépare d’autres demandes. Patientez un instant puis réessayez.",
  "Les données ont changé ou sont occupées. Réessayez.",
];

/** Give read-only requests one owner-bound retry after short storage contention. */
export async function afterAedeReadContention<T>(read: () => Promise<T>, current: () => boolean) {
  const started = Date.now();
  try {
    return await read();
  } catch (failure) {
    if (!current()) return;
    // Do not start a second native retry cycle after a server wait.
    if (Date.now() - started >= 2000) throw failure;
    const message = errorMessage(failure);
    if (!transientRead.some((key) => message === key || message === t(key))) throw failure;
    await new Promise<void>((resolve) => setTimeout(resolve, 1000));
    return current() ? read() : undefined;
  }
}
