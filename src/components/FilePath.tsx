import { createResource, createSignal, onCleanup } from "solid-js";
import { useLibrary } from "../library/context";
import { canRevealFile, revealFile } from "../library/file-location";
import { getRuntimeInfo, libraryFolderAction, requestAede } from "../platform/desktop";
import { Feedback } from "./Feedback";
import { FilePathView } from "./FilePathView";

/** Show a catalogue file in the system browser when it belongs to this computer. */
export function FilePath(props: { path: string; reference: string | null | undefined }) {
  const library = useLibrary();
  const [runtime] = createResource(getRuntimeInfo);
  const [busy, setBusy] = createSignal(false),
    [error, setError] = createSignal("");
  let alive = true;
  onCleanup(() => {
    alive = false;
  });
  const available = () =>
    canRevealFile({
      reference: props.reference,
      session: library.localSession(),
      capabilities: runtime()?.capabilities,
    });
  async function reveal() {
    const reference = props.reference,
      session = library.localSession();
    if (busy() || !reference || !session) return;
    const current = () =>
      alive && library.localSession() === session && props.reference === reference;
    setBusy(true);
    setError("");
    try {
      await revealFile(reference, {
        read: (path, query = {}) => requestAede(path, query, "GET", null, "local", session),
        reveal: (id) => libraryFolderAction(id, "reveal", "local", session),
        current,
      });
    } catch (failure) {
      if (current()) setError(failure instanceof Error ? failure.message : String(failure));
    } finally {
      if (alive) setBusy(false);
    }
  }
  return (
    <>
      <FilePathView
        path={props.path}
        busy={busy()}
        onReveal={available() ? () => void reveal() : undefined}
      />
      <Feedback error message={error()} onClose={() => setError("")} />
    </>
  );
}
