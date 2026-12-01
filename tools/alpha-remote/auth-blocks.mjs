// Blocs privés de la configuration Auth : relais SMTP et connexion Google.
// Les valeurs viennent du coffre Infisical (ou du fichier privé hors dépôt).
//
// Pour un serveur déjà en service, écrire les blocs dans un fichier privé à
// fusionner dans sa configuration, sans rien afficher :
//   infisical run --env=staging -- node tools/alpha-remote/auth-blocks.mjs \
//     <fichier> --origin https://alpha.tekomove.com
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { GOOGLE_FIELDS, privateSettings, SMTP_FIELDS } from "./private-settings.mjs";

// Sans ce réglage, Auth plafonne les envois à 2 e-mails par heure.
export const RATE_LIMIT_BLOCK = `
[auth.rate_limit]
email_sent = 120
`;

/** Sans relais, aucun code ne part : les comptes par e-mail restent fermés. */
export function smtpBlock(root) {
  const smtp = privateSettings({
    label: "Relais SMTP",
    file: resolve(root, ".local/alpha-services/smtp.json"),
    fields: SMTP_FIELDS,
  });
  if (!smtp) return "";
  if (!/^\d{2,5}$/.test(smtp.port)) throw new Error("Relais SMTP : port invalide");
  return `
[auth.email.smtp]
enabled = true
host = "${smtp.host}"
port = ${Number(smtp.port)}
user = "${smtp.user}"
pass = "${smtp.pass}"
admin_email = "${smtp.sender}"
sender_name = "Teko"
`;
}

/** Client OAuth « application Web ». `origin` : adresse publique du serveur,
 *  quand elle diffère de celle qu'Auth connaît (serveur derrière une passerelle). */
export function googleBlock(root, origin) {
  const google = privateSettings({
    label: "Connexion Google",
    file: resolve(root, ".local/alpha-services/google-oauth.json"),
    fields: GOOGLE_FIELDS,
  });
  if (!google) return "";
  const redirect = origin ? `redirect_uri = "${origin}/auth/v1/callback"\n` : "";
  return `
[auth.external.google]
enabled = true
client_id = "${google.clientId}"
secret = "${google.secret}"
${redirect}`;
}

if (import.meta.filename === resolve(process.argv[1] ?? "")) {
  const [target, flag, origin] = process.argv.slice(2);
  if (!target || (flag !== undefined && flag !== "--origin")) {
    throw new Error("Usage : auth-blocks.mjs <fichier> [--origin https://…]");
  }
  if (origin !== undefined && !/^https:\/\/[a-z0-9.-]+$/.test(origin)) {
    throw new Error("Origine HTTPS sans chemin attendue");
  }
  const root = resolve(import.meta.dirname, "../..");
  const smtp = smtpBlock(root);
  const google = googleBlock(root, origin);
  writeFileSync(target, `${RATE_LIMIT_BLOCK}${smtp}${google}`, { mode: 0o600 });
  console.info(
    `Blocs écrits : limite d'envoi${smtp ? ", relais SMTP" : ""}${google ? ", Google" : ""}.`,
  );
}
