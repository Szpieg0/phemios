import { IconButton } from "../../../packages/ui/IconButton";
import { t } from "../../i18n";
import { For, Show } from "solid-js";
import { FolderContentView } from "./FolderContentView";
import { canPreview, type createFolderContent } from "./content-reading";
import type { FolderProvider } from "./model";
import { Icon } from "../Icon";
import { entryIcon, entryKindLabel, sizeLabel, type FolderEntry } from "./model";
export function FolderPreview(props: {
  entries: readonly FolderEntry[];
  provider: FolderProvider;
  reading?: ReturnType<typeof createFolderContent> | undefined;
  onExpand?: (entry: FolderEntry) => void;
}) {
  const entry = () => (props.entries.length === 1 ? props.entries[0] : undefined);
  return (
    <aside class="folder-browser-preview" aria-label={t("Aperçu de la sélection")}>
      <Show
        when={entry()}
        fallback={
          <>
            <Icon name="folder" />
            <h3>
              {props.entries.length
                ? t("{0} éléments sélectionnés", props.entries.length)
                : t("Aperçu")}
            </h3>
            <p>{t("Sélectionnez un fichier ou un dossier pour afficher ses informations.")}</p>
          </>
        }
      >
        {(value) => (
          <>
            <div class="folder-browser-preview-icon">
              <Icon name={entryIcon(value().kind)} />
            </div>
            <div class="folder-preview-heading">
              <h3>{value().name}</h3>
              <Show when={canPreview(value()) && props.provider.preview && props.onExpand}>
                <IconButton
                  label={t("Agrandir l’aperçu")}
                  icon={<Icon name="maximize" />}
                  onClick={() => props.onExpand?.(value())}
                />
              </Show>
            </div>
            <dl>
              <dt>{t("Type")}</dt>
              <dd>{entryKindLabel(value().kind)}</dd>
              <dt>{t("Taille")}</dt>
              <dd>{value().kind === "directory" ? t("Non calculée") : sizeLabel(value().size)}</dd>
              <dt>{t("Accès")}</dt>
              <dd>
                {value().readable === false
                  ? t("Refusé")
                  : value().kind === "link"
                    ? t("Lien non parcouru")
                    : value().readable === true
                      ? t("Lecture")
                      : t("Non vérifié")}
              </dd>
              <For each={Object.entries(value().details ?? {})}>
                {([key, text]) => (
                  <>
                    <dt>{key}</dt>
                    <dd>{text}</dd>
                  </>
                )}
              </For>
            </dl>
            <Show when={canPreview(value()) && props.reading}>
              {(reading) => <FolderContentView entry={value()} reading={reading()} />}
            </Show>
          </>
        )}
      </Show>
    </aside>
  );
}
