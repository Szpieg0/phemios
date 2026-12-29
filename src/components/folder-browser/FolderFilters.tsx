import { t } from "../../i18n";
import { createSortScrollRetention } from "../../navigation/sort-scroll";
import { Icon } from "../Icon";
import { Button } from "../../../packages/ui/Button";
import { CheckboxRow } from "../../../packages/ui/CheckboxRow";
import { ChoiceSelect } from "../ChoiceSelect";
import type { SortKey } from "./model";
export function FolderFilters(props: {
  sort: SortKey;
  setSort: (v: SortKey) => void;
  reverse: boolean;
  setReverse: (v: boolean) => void;
  hidden: boolean;
  setHidden: (v: boolean) => void;
  audio: boolean;
  setAudio: (v: boolean) => void;
}) {
  const sortScroll = createSortScrollRetention();
  return (
    <div class="folder-browser-options">
      <ChoiceSelect
        label={t("Trier par")}
        value={props.sort}
        options={[
          { value: "name", label: t("Nom") },
          { value: "modified", label: t("Modification") },
          { value: "size", label: t("Taille") },
          { value: "kind", label: t("Type") },
        ]}
        onChange={(value) => props.setSort(value as SortKey)}
      />
      <Button
        title={t("Ordre inverse")}
        icon={<Icon name="reverse" />}
        aria-pressed={props.reverse}
        onPointerDown={sortScroll.capture}
        onKeyDown={sortScroll.capture}
        onClick={(event) => sortScroll.run(event, () => props.setReverse(!props.reverse))}
      >
        {t("Ordre inverse")}
      </Button>
      <CheckboxRow
        checked={props.hidden}
        onChange={(e) => props.setHidden(e.currentTarget.checked)}
      >
        {t("Masqués")}
      </CheckboxRow>
      <CheckboxRow checked={props.audio} onChange={(e) => props.setAudio(e.currentTarget.checked)}>
        {t("Audio uniquement")}
      </CheckboxRow>
    </div>
  );
}
