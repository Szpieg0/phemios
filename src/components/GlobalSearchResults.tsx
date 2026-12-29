import { createMemo, For, Show, type JSX } from "solid-js";
import {
  globalKinds,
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
  hideEmpty?: boolean;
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
  const visible = createMemo(() =>
    globalKinds.filter(
      (category) =>
        (props.kind === "all" || props.kind === category) &&
        props.reply?.sources.some((row) => (row.groups[category]?.total ?? 0) > 0),
    ),
  );
  return (
    <>
      <Show
        when={
          !props.busy &&
          !props.hideEmpty &&
          !!props.reply?.sources.length &&
          !props.reply.errors.length &&
          !visible().length
        }
      >
        <EmptyState icon="search">{t("Aucun résultat.")}</EmptyState>
      </Show>
      <For each={visible()}>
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
                const page = () => {
                  const value = row().groups[category];
                  return value?.total ? value : undefined;
                };
                const results = createKeyedRows(
                  () => page()?.items ?? [],
                  (item) => (category === "collections" ? item.id! : item.reference!),
                );
                return (
                  <Show when={page()}>
                    {(admitted) => (
                      <div class="global-search-source">
                        <div class="global-search-source-heading">
                          <span>{sourceLabel(source)}</span>
                          <span class="muted">
                            {row().approximate && admitted().total
                              ? t("Résultats proches · {0}", admitted().total)
                              : t("{0} résultat(s)", admitted().total)}
                          </span>
                        </div>
                        <div class="album-grid">
                          <For each={results.keys()}>
                            {(key) => {
                              const item = results.row(key);
                              return (
                                <AlbumCardView
                                  href={href(category, item(), source)}
                                  title={item().title}
                                  year={item().detail}
                                  artwork={props.artwork(category, item())}
                                  actions={props.actions(category, item(), source)}
                                  details={<RelationsEntry reference={item().reference} compact />}
                                />
                              );
                            }}
                          </For>
                        </div>
                        <Show when={admitted().offset >= admitted().total}>
                          <button
                            type="button"
                            class="global-search-more"
                            disabled={props.busy}
                            onClick={() => props.onPage(source, 0)}
                          >
                            {t("Recharger la première page")}
                          </button>
                        </Show>
                        <Show
                          when={
                            props.kind !== "all" &&
                            admitted().total > admitted().limit &&
                            admitted().offset < admitted().total
                          }
                        >
                          <Pagination
                            offset={admitted().offset}
                            size={admitted().limit}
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
    </>
  );
}
