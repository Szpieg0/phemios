import { Show, type JSX } from "solid-js";
import { t } from "../i18n";
import "./AnalysisListeningView.css";

/** Keep marker and cursor on the same axis. A saved PNG may include its own margins and axes. */
export function AnalysisListeningView(props: {
  start: number;
  duration: number;
  position: number | undefined;
  path: string | undefined;
  failed: boolean;
  children: JSX.Element;
}) {
  const x = (seconds: number) => Math.max(0, Math.min(1000, (seconds / props.duration) * 1000));
  return (
    <div class="analysis-listening">
      <Show
        when={props.path}
        fallback={
          <p class="far-hint">
            {props.failed ? t("Forme d’onde indisponible") : t("Calcul de la forme d’onde…")}
          </p>
        }
      >
        <svg
          role="img"
          aria-label={t("Forme d’onde")}
          viewBox="0 0 1000 40"
          preserveAspectRatio="none"
        >
          <line x1="0" x2="1000" y1="20" y2="20" />
          <path d={props.path} />
          <line class="analysis-defect" x1={x(props.start)} x2={x(props.start)} y1="0" y2="40" />
          <Show when={props.position !== undefined}>
            <line
              class="analysis-cursor"
              x1={x(props.position ?? 0)}
              x2={x(props.position ?? 0)}
              y1="0"
              y2="40"
            />
          </Show>
        </svg>
      </Show>
      {props.children}
    </div>
  );
}
