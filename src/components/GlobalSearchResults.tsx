import { For, Show, type JSX } from "solid-js";
import {
  globalKinds,
  relatedKinds,
  type GlobalKind,
  type GlobalHit,
  type GlobalReply,
} from "../library/global-search";
import { createKeyedRows } from "../library/keyed-rows";
import { sourceLabel, type SourceId } from "../library/sources";
import { AlbumCardView } from "./AlbumCardView";
import { Pagination } from "./Pagination";
import { EmptyState } from "./EmptyState";
import { t } from "../i18n";
import { collectionHref } from "../navigation/collection-menu";
import { musicEntityLink } from "../library/music-entity";
import { RelationsEntry } from "./RelationsEntry";
const labels = {
  artists: "Artistes",
  albums: "Albums",
  tracks: "Pistes",
  collections: "Collections",
  works: "Œuvres",
  recordings: "Enregistrements",
  release_groups: "Groupes d’éditions",
} as const;
/** Both engines retain their own identities, counts and independent result pages. */
export function GlobalSearchResults(props: {
  reply?: GlobalReply | undefined;
  kind: GlobalKind | "all";
  busy: boolean;
  /** Playlists, radio stations or podcasts matched, so the page is not empty. */
  elsewhere?: boolean | undefined;
  onKind: (kind: GlobalKind) => void;
  onPage: (source: SourceId, offset: number) => void;
  artwork: (kind: GlobalKind, item: GlobalHit) => JSX.Element;
  actions: (kind: GlobalKind, item: GlobalHit, source: SourceId) => JSX.Element;
}) {
  const href = (category: GlobalKind, item: GlobalHit, source: SourceId) =>
    category === "collections"
      ? collectionHref(item.id ?? "", source)
      : musicEntityLink(item.reference ?? "");
  const sources = createKeyedRows(
    () => props.reply?.sources ?? [],
    (row) => row.source,
  );
  const card = (category: GlobalKind, item: () => GlobalHit, source: SourceId) => (
    <AlbumCardView
      href={href(category, item(), source)}
      title={item().title}
      year={item().detail}
      artwork={props.artwork(category, item())}
      actions={props.actions(category, item(), source)}
      details={<RelationsEntry reference={item().reference} compact />}
    />
  );
  const related = () =>
    relatedKinds.flatMap((category) => {
      const rows = (props.reply?.sources ?? []).flatMap((row) =>
        (row.related?.[category] ?? []).map((item) => ({ item, source: row.source })),
      );
      return rows.length ? [{ category, rows }] : [];
    });
  const found = (category: GlobalKind) =>
    !!props.reply?.sources.some((row) => row.groups[category]?.total);
  // Every library answered and none has a match: only then is “no results” a fact.
  const nothing = () =>
    !props.busy &&
    !props.elsewhere &&
    !!props.reply?.sources.length &&
    !props.reply.errors.length &&
    !globalKinds.some(found) &&
    !related().length;
  return (
    <>
      <Show when={nothing()}>
        <EmptyState icon="search">{t("Aucun résultat.")}</EmptyState>
      </Show>
      <For
        each={globalKinds.filter(
          (category) => found(category) && (props.kind === category || props.kind === "all"),
        )}
      >
        {(category) => (
          <section class="global-search-group" aria-label={t(labels[category])}>
            <div class="section-heading">
              <h2>{t(labels[category])}</h2>
              <Show
                when={
                  props.kind === "all" &&
                  props.reply?.sources.some((row) => (row.groups[category]?.total ?? 0) > 8)
                }
              >
                <button onClick={() => props.onKind(category)}>
                  {t("Voir tous les résultats")}
                </button>
              </Show>
            </div>
            <For each={sources.keys()}>
              {(key) => {
                const row = sources.row(key);
                const source = row().source;
                const page = () => row().groups[category];
                const results = createKeyedRows(
                  () => page()?.items ?? [],
                  (item) => (category === "collections" ? item.id! : item.reference!),
                );
                return (
                  <Show when={page()?.total ? page() : undefined}>
                    {(admitted) => (
                      <div class="global-search-source">
                        <div class="global-search-source-heading">
                          <span>{sourceLabel(source)}</span>
                          <span class="muted">{t("{0} résultat(s)", admitted().total)}</span>
                        </div>
                        <div class="album-grid">
                          <For each={results.keys()}>
                            {(key) => card(category, results.row(key), source)}
                          </For>
                        </div>
                        <Show when={props.kind !== "all" && admitted().total > 50}>
                          <Pagination
                            offset={admitted().offset}
                            size={50}
                            total={admitted().total}
                            count={admitted().items.length}
                            busy={props.busy}
                            onOffset={(value) => props.onPage(source, value)}
                          />
                        </Show>
                      </div>
                    )}
                  </Show>
                );
              }}
            </For>
          </section>
        )}
      </For>
      <Show when={related().length}>
        <section class="global-search-group" aria-label={t("Résultats proches")}>
          <h2>{t("Résultats proches")}</h2>
          <p class="muted">
            {t("Les mêmes mots dans un autre ordre, ou une orthographe voisine.")}
          </p>
          <For each={related()}>
            {(group) => (
              <div class="global-search-source">
                <h3>{t(labels[group.category])}</h3>
                <div class="album-grid">
                  <For each={group.rows}>
                    {(row) => card(group.category, () => row.item, row.source)}
                  </For>
                </div>
              </div>
            )}
          </For>
        </section>
      </Show>
    </>
  );
}
