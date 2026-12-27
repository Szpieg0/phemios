import { Show } from "solid-js";
import { t } from "../../i18n";
/** Counts describe the loaded page set; they never imply a recursive library count. */
export function FolderFooter(props: {
  visible: number;
  loaded: number;
  selected: number;
  more: boolean;
}) {
  return (
    <footer class="folder-browser-footer" role="status">
      {t("{0} / {1} éléments chargés", props.visible, props.loaded)} ·{" "}
      {t("{0} sélectionné(s)", props.selected)}
      <Show when={props.more}> · {t("D’autres éléments restent à charger")}</Show>
      <span>{t("Maj : plage · ⌘/Ctrl : sélection multiple · Entrée : ouvrir / lire")}</span>
    </footer>
  );
}
