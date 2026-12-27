export type Language = "fr" | "en";

/** Follow the WebView's primary system language. English covers all unsupported locales. */
export function systemLanguage(): Language {
  const preferred = globalThis.window?.navigator?.language;
  return /^fr(?:-|$)/i.test(preferred ?? "") ? "fr" : "en";
}

/** Copy needed before the application or its translation catalog can load. */
export const startupMessages = {
  fr: {
    status: "Démarrage de Phémios",
    tagline: "Le son prend vie avec Aède",
    heading: "Phémios n’a pas pu démarrer",
    details: "Une erreur a interrompu le chargement de l’interface.",
    retry: "Recharger l’interface",
  },
  en: {
    status: "Starting Phémios",
    tagline: "Sound comes to life with Aède",
    heading: "Phémios could not start",
    details: "An error interrupted the loading of the interface.",
    retry: "Reload the interface",
  },
};

/** Keep the document and any still-visible startup text in the applied language. */
export function applyDocumentLanguage(language: Language) {
  if (typeof document === "undefined") return;
  document.documentElement.lang = language;
  const signal = document.getElementById?.("startup-signal");
  if (!signal) return;
  const copy = startupMessages[language];
  signal.setAttribute("aria-label", copy.status);
  const tagline = signal.querySelector("p");
  if (tagline) tagline.textContent = copy.tagline;
}
