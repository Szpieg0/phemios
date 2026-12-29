import { afterEach, expect, it } from "vitest";
import english from "./en.json";
import { changeLanguage } from "./index";
import { nativeMessage, nativeTemplates } from "./native-message";

afterEach(() => changeLanguage("fr"));
const dictionary: Readonly<Record<string, string>> = english;
const known = new Set([...Object.keys(dictionary), ...Object.values(dictionary)]);

it("translates the reported DVD folder error and errors that insert a cause", () => {
  changeLanguage("en");
  expect(nativeMessage("Ce dossier ne contient pas de structure VIDEO_TS valide.")).toBe(
    "This folder does not contain a valid VIDEO_TS structure.",
  );
  expect(nativeMessage("Lecture Aède refusée : Mode invalide.")).toBe(
    "Aède refused playback: Invalid mode.",
  );
  expect(nativeMessage("Partage arrêté.\nFormat préparé : AAC-LC, 48000 Hz, 2 canaux.")).toBe(
    "Sharing stopped.\nPrepared format: AAC-LC, 48000 Hz, 2 channels.",
  );
});

it("keeps French errors, inserted system text and unknown service errors as supplied", () => {
  const failure = "Accès MTP : device (busy) [42] $&";
  expect(nativeMessage(failure)).toBe(failure);
  changeLanguage("en");
  expect(nativeMessage(failure)).toBe("MTP access: device (busy) [42] $&");
  expect(nativeMessage("Service says no")).toBe("Service says no");
  expect(nativeMessage("constructor")).toBe("constructor");
  expect(nativeMessage("Accès MTP : Folder · {0}")).toBe("MTP access: Folder · {0}");
});

it("distinguishes AcoustID application and user key failures", () => {
  changeLanguage("en");
  expect(
    nativeMessage(
      "AcoustID refuse la clé utilisateur. Vérifiez celle affichée sur votre compte AcoustID et renseignez-la dans Paramètres → Sources externes ou sur le serveur Aède utilisé.",
    ),
  ).toContain("user key");
  expect(
    nativeMessage(
      "AcoustID refuse la clé d’application du moteur Aède utilisé. Mettez à jour le moteur local ou vérifiez la configuration du serveur Aède.",
    ),
  ).toContain("application key");
});

it("has an English entry for every inserted-value template", () => {
  for (const template of nativeTemplates) expect(dictionary[template], template).toBeTruthy();
});

const french =
  /[àâçéèêëîïôûùœÀÉÈÊ’]|\b(?:les?|la|une?|des|du|est|pas|cette|dans|pour|sur|sans|invalides?|indisponibles?|interrompue?|inattendue?|absente?|impossible)\b/i;
/** Product names, bilingual data and documents that carry their own two languages. */
const exempt = [
  /^Phémios(?: · MTV| preferences| theme)?$/,
  /^PHÉMIOS$/,
  /^This application uses Discogs’ API/,
  /^Aède\b(?! )/,
  /^Aède (?:DSP profile|JSON)$/,
  /current Aède core\.$/,
  /^--label=/,
  /^\\u\{feff\}|^\\uFEFF/i,
  /\b(?:Phémios|Aède)\b(?=[^àâçèêëîïôûùœ’]*$)(?=.*\b(?:account|player|command|route|sharing|audio tracks|selection)\b)/,
];

it("has an English entry for every French message written in native code", () => {
  const sources = import.meta.glob<string>(
    [
      "../../core/src/**/*.rs",
      "../../src-tauri/src/**/*.rs",
      "../../crates/*/src/**/*.rs",
      "!../../**/*test*",
      "!../../**/*tests*/**",
      "!../../src-tauri/src/{main,menu,language}.rs",
    ],
    { query: "?raw", import: "default", eager: true },
  );
  expect(Object.keys(sources).length).toBeGreaterThan(100);
  const missing: string[] = [];
  for (const [file, raw] of Object.entries(sources)) {
    const source = raw
      .replaceAll(/^\s*\/\/.*$/gm, "")
      .replaceAll(/\\\n\s*/g, "")
      .split("#[cfg(test)]\nmod tests {")[0]!;
    for (const [, literal] of source.matchAll(/"((?:[^"\\]|\\.)*)"/g)) {
      const message = literal!.replaceAll('\\"', '"').replaceAll("\\n", "\n");
      // Inserted values are covered line by line by the templates above.
      if (!message.includes(" ") || !french.test(message) || known.has(message)) continue;
      if (exempt.some((pattern) => pattern.test(message))) continue;
      // Model instructions and fictional catalogue facts are never interface messages.
      if (file.endsWith("/assistant.rs") && message.startsWith("Design one Aède smart collection."))
        continue;
      if (
        file.endsWith("/assistant_dj.rs") &&
        [
          "Les Veilleurs d'étain",
          "Nuits électriques",
          "Une batterie qui donne envie de marcher plus vite",
        ].includes(message)
      )
        continue;
      // The DJ host selects these bilingual character names in Rust.
      if (file.endsWith("/dj_host.rs") && ["Le Professeur", "Le Grognon"].includes(message))
        continue;
      const lines = message
        .split("\n")
        .filter((line) => !/^\{\w*\}(?: · \{\w*\})?$/.test(line))
        .map((line) => {
          let index = 0;
          return line.replaceAll(/\{\w*\}/g, () => `{${index++}}`);
        });
      if (!lines.every((line) => known.has(line))) missing.push(`${file}: ${message}`);
    }
  }
  expect(missing).toEqual([]);
});

it("shows no French text directly in a component", () => {
  const sources = import.meta.glob<string>(
    ["../**/*.tsx", "../../packages/**/*.tsx", "!../**/*.test.tsx"],
    { query: "?raw", import: "default", eager: true },
  );
  const raw: string[] = [];
  const translatedLabels = /\/physical\//; // Its form fields translate their own `label`.
  for (const [file, source] of Object.entries(sources)) {
    for (const [, name, text] of source.matchAll(
      /\s(title|label|aria-label|placeholder|alt|message|heading)="([^"]{2,})"/g,
    ))
      if (
        !(name === "label" && translatedLabels.test(file)) &&
        !exempt.some((pattern) => pattern.test(text!)) &&
        (french.test(text!) || (dictionary[text!] ?? text) !== text)
      )
        raw.push(`${file}: ${name}="${text}"`);
    for (const [, text] of source.matchAll(/>\s*([^<>{}=;()]{2,}?)\s*</g)) {
      const value = text!.replaceAll(/\s+/g, " ");
      if (
        (dictionary[value] ?? value) !== value ||
        (french.test(value) && !exempt.some((pattern) => pattern.test(value)))
      )
        raw.push(`${file}: ${value}`);
    }
  }
  expect(raw).toEqual([]);
});
