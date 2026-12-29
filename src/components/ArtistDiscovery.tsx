import { Show } from "solid-js";
import { t } from "../i18n";
import { presentationRead } from "../library/presentation-read";
import { sourceCapabilities } from "../library/album-visibility";
import { parseArtistDiscovery } from "../library/artist-discovery";
import { createCatalogDetail } from "../library/catalog-detail";
import { useLibrary } from "../library/context";
import { referenceSource } from "../library/sources";
import { Artwork } from "./Artwork";
import { CoverPlay } from "./CoverPlay";
import { Feedback } from "./Feedback";
import { ArtistDiscoveryView } from "./ArtistDiscoveryView";

/** Optional read bound to the artist and login. Old engines keep the existing artist page. */
export function ArtistDiscovery(props: { reference: string }) {
  const library = useLibrary();
  const discovery = createCatalogDetail(
    () => props.reference,
    () => library.sessionFor(props.reference),
    async (ref, owner, admission) => {
      const source = referenceSource(ref);
      if (
        !(await sourceCapabilities(source, owner)).includes("artist_discovery") ||
        !admission.current()
      )
        return;
      return parseArtistDiscovery(
        await presentationRead(
          "/api/me/v1/presentation/artist-discovery",
          { ref },
          source,
          owner,
          admission.current,
        ),
        ref,
      );
    },
  );
  return (
    <>
      <Show when={discovery.loading()}>
        <p role="status">{t("Recherche d’artistes dans votre bibliothèque…")}</p>
      </Show>
      <Feedback error message={discovery.error()} />
      <Show when={discovery.current()}>
        {(rows) => (
          <ArtistDiscoveryView
            rows={rows()}
            artwork={(row) => (
              <Artwork
                priority
                thumbnail
                album={{
                  reference: row.release,
                  artist: row.reference,
                  title: row.title,
                  year: row.year,
                  compilation: false,
                  tags: [],
                  cover: row.cover_available,
                }}
              />
            )}
            actions={(row) => <CoverPlay reference={row.release} title={row.title} />}
          />
        )}
      </Show>
    </>
  );
}
