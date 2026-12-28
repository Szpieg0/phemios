import { Show } from "solid-js";
import { t } from "../i18n";
import { ApiKeyField } from "./ApiKeyField";

/** The personal key, distinct from the application key kept in the field above it. */
export function AcoustidUserKeyField(
  props: Omit<Parameters<typeof ApiKeyField>[0], "label"> & { supported: boolean | undefined },
) {
  return (
    <div class="acoustid-user-key">
      <ApiKeyField
        {...props}
        label={t("AcoustID · clé utilisateur")}
        disabled={props.disabled || props.supported !== true}
      />
      <Show when={props.supported === false}>
        <p class="notice">
          {t("Mettez à jour puis redémarrez Phémios pour enregistrer la clé utilisateur AcoustID.")}
        </p>
      </Show>
      <p class="muted">
        {t(
          "AcoustID utilise deux clés gratuites : celle de l’application, dans le champ précédent, et la vôtre, ici. À partir du 1er janvier 2027, la recherche d’un enregistrement demande les deux.",
        )}{" "}
        <a href="https://acoustid.org/api-key" target="_blank" rel="noopener noreferrer">
          {t("Obtenir ma clé utilisateur")}
        </a>
      </p>
    </div>
  );
}
