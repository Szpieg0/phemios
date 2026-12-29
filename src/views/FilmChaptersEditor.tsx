import { createEffect, createMemo, createSignal, on, onCleanup, Show } from "solid-js";
import { CatalogueDisclosure } from "../components/CatalogueDisclosure";
import { Feedback } from "../components/Feedback";
import { FilmChaptersView } from "../components/FilmChaptersView";
import "../components/LibraryTools.css";
import { t } from "../i18n";
import { useLibrary } from "../library/context";
import { createDiagnosticRead } from "../library/diagnostic-read";
import { readFilms, splitFilm, type Film } from "../library/film-chapters";
import { referenceSource } from "../library/sources";
import { requestAede } from "../platform/desktop";
import { DiscNamesEditor } from "./DiscNamesEditor";

/** List a concert film as one track or by chapter. Absent when no file has chapters. */
export function FilmChaptersEditor(props: { reference: string }) {
  const library = useLibrary();
  const [busy, setBusy] = createSignal(false);
  const [result, setResult] = createSignal({ message: "", failed: false });
  const scope = createMemo(() => {
    const owner = library.sessionFor(props.reference);
    return owner?.account.role === "admin" ? { reference: props.reference, owner } : undefined;
  });
  let alive = true;
  onCleanup(() => (alive = false));
  createEffect(
    on(scope, () => {
      setBusy(false);
      setResult({ message: "", failed: false });
    }),
  );
  const read = createDiagnosticRead(
    () => scope() ?? false,
    (held, admission) => readFilms(held.reference, held.owner, admission.current),
    { retainOnError: true, retainWithin: (held) => held.reference },
  );
  const films = () => read.current() ?? [];
  async function split(film: Film, wanted: boolean) {
    const held = scope();
    if (!held || busy()) return;
    const current = () => alive && scope() === held;
    setBusy(true);
    setResult({ message: "", failed: false });
    let saved = false;
    try {
      saved = await splitFilm(film, wanted, held.owner);
      if (!current()) return;
      const source = referenceSource(held.reference);
      if (saved)
        await library.scans.start(source, (owner) =>
          requestAede("/api/admin/v1/scan", {}, "POST", {}, source, owner),
        );
      if (!current()) return;
      setResult({
        message: t("Choix enregistré. Après le scan, retrouvez ce film dans la bibliothèque."),
        failed: false,
      });
    } catch (failure) {
      if (!current()) return;
      const reason = failure instanceof Error ? failure.message : String(failure);
      setResult({
        message: saved ? t("Choix enregistré, mais le scan n’a pas démarré : {0}", reason) : reason,
        failed: true,
      });
    } finally {
      if (current()) {
        await read.refetchAfterWrite();
        if (current()) setBusy(false);
      }
    }
  }
  return (
    <Show when={scope() && (films().length || result().message || read.error())}>
      <CatalogueDisclosure
        class="library-tools-panel"
        open
        heading={<span>{t("Chapitres du film")}</span>}
      >
        <Feedback error persistent message={read.error()} />
        <Feedback
          message={result().message}
          error={result().failed}
          persistent={result().failed}
          onClose={() => setResult({ message: "", failed: false })}
        />
        <Show when={films().length}>
          <FilmChaptersView
            films={films()}
            busy={busy()}
            onSplit={(film, wanted) => void split(film, wanted)}
          />
        </Show>
      </CatalogueDisclosure>
      <Show when={props.reference.startsWith("release:") && films().some((film) => film.listed)}>
        <DiscNamesEditor film reference={props.reference} />
      </Show>
    </Show>
  );
}
