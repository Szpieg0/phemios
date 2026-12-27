import { Show, type Component, type JSX } from "solid-js";
import { Dynamic } from "solid-js/web";
import type { AnalysisModel } from "./model";
import type { ReportTranslate } from "./presentation";
import { ReportDisclosure } from "./ReportDisclosure";
import { Icon } from "../components/Icon";

/** The desktop supplies its inspector. The standalone reader has its own host summary. */
export interface ResultsProps {
  data: AnalysisModel;
  locale: string;
  open: boolean;
  onChange: (open: boolean) => void;
  children?: JSX.Element;
}

/** Reuse the saved coverage disclosure for the host's full results. */
export function AnalysisCoverage(
  props: ResultsProps & {
    results: Component<ResultsProps> | undefined;
    tr: ReportTranslate;
  },
) {
  const notes = () => (
    <>
      <p>{props.data.missing.map((label) => props.tr(label)).join(" · ")}</p>
      <Show when={props.data.coverage?.length}>
        <p>
          {props.tr("Analyses demandées :")} {props.data.coverage?.join(" · ")}
        </p>
      </Show>
      <p>
        {props.tr(
          "Une valeur absente n’est pas zéro. Aucune mesure n’est déduite des autres pistes.",
        )}
      </p>
    </>
  );
  const title = () => props.tr("Mesures non fournies par ce rapport");
  return (
    <Show
      when={props.results}
      fallback={
        <>
          <Show when={props.data.error}>
            <div class="far-observation far-error" role="alert">
              <Icon name="missing" />
              <div>
                <strong>{props.tr("Analyse incomplète")}</strong>
                <p class="far-diagnostic">{props.data.error}</p>
              </div>
            </div>
          </Show>
          <Show when={props.data.missing.length}>
            <ReportDisclosure label={title()} open={props.open} onChange={props.onChange} section>
              {notes()}
            </ReportDisclosure>
          </Show>
        </>
      }
    >
      <Dynamic
        component={props.results}
        data={props.data}
        locale={props.locale}
        open={props.open}
        onChange={props.onChange}
      >
        <Show when={props.data.missing.length}>
          <h3>{title()}</h3>
          {notes()}
        </Show>
      </Dynamic>
    </Show>
  );
}
