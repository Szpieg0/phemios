const preferenceKey = "phemios.site.language";

/** The homepage follows the browser's primary language when no choice is saved. */
export function homeLanguage(browserLocale, preferred) {
  if (preferred === "fr" || preferred === "en") return preferred;
  return /^fr(?:-|$)/i.test(browserLocale ?? "") ? "fr" : "en";
}

if (typeof window !== "undefined") {
  const page = new URL(window.location.href);
  const language = document.documentElement.lang;
  const requested = page.searchParams.get("lang");
  let preference = requested === language ? requested : null;
  try {
    if (preference) window.localStorage.setItem(preferenceKey, preference);
    else preference = window.localStorage.getItem(preferenceKey);
  } catch {
    // Explicit language links remain usable when browser storage is blocked.
  }

  if (language === "fr" && homeLanguage(window.navigator.language, preference) === "en") {
    const english = new URL("en/", page);
    english.search = page.search;
    english.hash = page.hash;
    window.location.replace(english);
  }
}
