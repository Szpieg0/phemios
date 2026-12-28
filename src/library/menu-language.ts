import { createEffect, createSignal } from "solid-js";
import { locale, type Language } from "../i18n";

/** Keep the native menu bar in the interface language; hosts without one are never called. */
export function followMenuLanguage(host: {
  supported: () => Promise<boolean>;
  publish: (language: Language) => Promise<void>;
  report?: (failure: unknown) => void;
}) {
  const report = host.report ?? console.error;
  const [ready, setReady] = createSignal(false);
  void host.supported().then(setReady).catch(report);
  createEffect(() => {
    const language = locale();
    if (ready()) void host.publish(language).catch(report);
  });
}
