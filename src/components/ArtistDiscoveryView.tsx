import { For, Show, type JSX } from "solid-js";
import { t } from "../i18n";
import type { ArtistSuggestion, ArtistSuggestions } from "../library/artist-discovery";
import { AlbumCount } from "./AlbumCount";
import { AlbumCardView } from "./AlbumCardView";
import "./ArtistDiscovery.css";

function explain({ kind, detail }: ArtistSuggestion["reasons"][number]) {
  switch (kind) {
    case "musician":
      return t("Musicien en commun · {0}", detail);
    case "performer":
      return t("Interprète en commun · {0}", detail);
    case "producer":
      return t("Production · {0}", detail);
    case "composer":
      return t("Composition · {0}", detail);
    case "collaboration":
      return t("Crédités sur une même piste");
    case "genre":
      return t("Genre commun · {0}", detail);
    case "instrument":
      return t("Instrument commun · {0}", detail);
    case "sound":
      return t("Tempo et timbre proches");
    case "period":
      return t("Sorties à cinq ans ou moins d’intervalle");
    case "country":
      return t("Même pays · {0}", detail);
    case "label":
      return t("Label en commun");
  }
}

/** Album and artist links have independent hit targets. Empty headings never occupy space. */
export function ArtistDiscoveryView(props: {
  rows: ArtistSuggestions;
  artwork: (row: ArtistSuggestion) => JSX.Element;
  actions: (row: ArtistSuggestion) => JSX.Element;
}) {
  return (
    <For each={["linked", "similar"] as const}>
      {(category) => (
        <Show when={props.rows[category].length > 0}>
          <section class="artist-discovery">
            <div class="section-heading">
              <h2>{category === "linked" ? t("Artistes liés") : t("Artistes similaires")}</h2>
            </div>
            <div class="album-grid">
              <For each={props.rows[category]}>
                {(row) => (
                  <AlbumCardView
                    reference={row.release}
                    artistReference={row.reference}
                    href={"#/album/" + encodeURIComponent(row.release)}
                    title={row.title}
                    year={row.year ?? ""}
                    artwork={props.artwork(row)}
                    actions={props.actions(row)}
                    heading={
                      <a
                        class="artist-discovery-name"
                        title={row.name}
                        href={"#/artist/" + encodeURIComponent(row.reference)}
                      >
                        {row.name}
                      </a>
                    }
                    details={
                      <div class="artist-discovery-details">
                        <span>
                          <AlbumCount value={row.album_count} />
                        </span>
                        <For each={row.reasons}>{(reason) => <span>{explain(reason)}</span>}</For>
                      </div>
                    }
                  />
                )}
              </For>
            </div>
          </section>
        </Show>
      )}
    </For>
  );
}
