// Réglages privés du déploiement : lus dans l'environnement (injecté par
// `infisical run --env=staging -- …`), sinon dans le fichier privé hors dépôt.
// Aucune valeur n'est jamais affichée ; seuls les noms le sont.
import { existsSync, readFileSync } from "node:fs";

/** Un guillemet, une barre oblique inverse ou un saut de ligne casserait le TOML généré. */
const UNSAFE = /["\\\n\r]/;

/**
 * @param {{ label: string, file: string, fields: Record<string, string> }} spec
 *   `fields` associe chaque clé du réglage à son nom de variable d'environnement.
 * @returns {Record<string, string> | null} null quand le réglage n'est fourni nulle part.
 */
export function privateSettings(spec, env = process.env) {
  const names = Object.entries(spec.fields);
  const fromEnv = names.filter(([, name]) => (env[name] ?? "") !== "");
  let values;
  if (fromEnv.length > 0) {
    // Jamais de mélange : un réglage à moitié fourni par l'environnement est une erreur.
    const missing = names.filter(([, name]) => (env[name] ?? "") === "").map(([, name]) => name);
    if (missing.length > 0) {
      throw new Error(`${spec.label} : variables manquantes ${missing.join(", ")}`);
    }
    values = Object.fromEntries(names.map(([key, name]) => [key, String(env[name])]));
  } else if (existsSync(spec.file)) {
    const stored = JSON.parse(readFileSync(spec.file, "utf8"));
    values = Object.fromEntries(names.map(([key]) => [key, String(stored[key] ?? "")]));
  } else {
    return null;
  }
  for (const [key] of names) {
    if (!values[key] || UNSAFE.test(values[key])) {
      throw new Error(`${spec.label} : champ ${key} manquant ou invalide`);
    }
  }
  return values;
}

export const SMTP_FIELDS = {
  host: "TEKO_SMTP_HOST",
  port: "TEKO_SMTP_PORT",
  user: "TEKO_SMTP_USER",
  pass: "TEKO_SMTP_PASS",
  sender: "TEKO_SMTP_SENDER",
};

export const GOOGLE_FIELDS = {
  clientId: "TEKO_GOOGLE_CLIENT_ID",
  secret: "TEKO_GOOGLE_SECRET",
};
