// Adapted from Dominik Powirski (@Szpieg0), Phémios #9, commit ceaec96f.
import { locale, t } from "./index";

/** Native errors that insert a value. Each one is also a dictionary key with numbered parameters. */
export const nativeTemplates = [
  "{0} Le compte est initialisé. Reconnectez-vous avec le mot de passe choisi.",
  "Impossible de confirmer la fréquence de sortie audio : {0}",
  "Lecture Aède refusée : {0}",
  "Apple Podcasts a répondu avec une erreur HTTP {0}. Réessayez plus tard ou utilisez un lien RSS.",
  "Recherche de photo d’artiste indisponible : {0}",
  "Photo d’artiste indisponible : {0}",
  "Image APE invalide ou non prise en charge : {0}",
  "Le CD a été retiré ou ne peut pas être lu : {0}",
  "Impossible de démarrer l’outil système : {0}",
  "Détection MTP : {0}",
  "Accès MTP : {0}",
  "Transfert MTP interrompu ; nettoyage impossible : {0}",
  "{0} ; nettoyage impossible : {1}",
  "Arrêt de la vérification MTP : {0}",
  "Format préparé : AAC-LC, {0} Hz, {1} canaux.",
  "Format préparé : {0}, {1} Hz, {2} bits, {3} canaux. Aucun repli automatique en AAC ou en stéréo.",
  "AirPlay : {0} · Prêt : {1}. Arrêt confirmé : {2}.",
  "HTTP GET (demandés/envoyés) : index {0}/{1}, initialisation {2}/{3}, fragments {4}/{5}. Erreurs réseau {6}.",
  "HTTP : HEAD {0}, ressources indisponibles (404) {1}, requêtes refusées {2}, GET avec Range {3}.",
  "Profil AirPlay : {0}. États reçus : {1}.",
  "HTTP GET (demandés/envoyés) : index {0}, variante {1}, initialisation {2}, fragments {3}. HEAD {4}, OPTIONS {5}, ressources indisponibles (404) {6}, refus {7}, erreurs réseau {8}. GET avec Range {9}, délais d’écriture dépassés {10}, déconnexions {11}. Fragments : {12} octets écrits, taille maximale demandée {13} octets.",
] as const;
const patterns = nativeTemplates.map((template) => ({
  template,
  pattern: new RegExp(
    `^${template
      .split(/\{\d+\}/)
      .map((part) => part.replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&"))
      .join("(.+?)")}$`,
  ),
}));

/** Translate a native error, including known inserted causes; unknown service text stays verbatim. */
export function nativeMessage(message: string): string {
  if (locale() === "fr") return message;
  return translateNative(message, 0);
}

function translateNative(message: string, depth: number): string {
  // A nested service error can contain arbitrary text. Stop at a reasonable
  // cause depth and preserve unrecognised values verbatim.
  if (depth >= 8) return message;
  const nested = (part: string) => translateNative(part, depth + 1);
  const exact = t(message);
  if (exact !== message) return exact;
  if (message.includes("\n")) return message.split("\n").map(nested).join("\n");
  for (const { template, pattern } of patterns) {
    const values = pattern.exec(message)?.slice(1);
    if (values) return t(template, ...values.map(nested));
  }
  return message.includes(" · ")
    ? message
        .split(" · ")
        .map((part) => t(part))
        .join(" · ")
    : message;
}
