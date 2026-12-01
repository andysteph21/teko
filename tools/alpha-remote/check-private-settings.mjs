// Contrôle du lecteur de réglages privés : `node tools/alpha-remote/check-private-settings.mjs`.
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { privateSettings, SMTP_FIELDS } from "./private-settings.mjs";

const dir = mkdtempSync(join(tmpdir(), "teko-settings-"));
const file = join(dir, "smtp.json");
const spec = { label: "Relais SMTP", file, fields: SMTP_FIELDS };
const full = {
  TEKO_SMTP_HOST: "smtp.exemple.test",
  TEKO_SMTP_PORT: "465",
  TEKO_SMTP_USER: "relais",
  TEKO_SMTP_PASS: "valeur-de-test",
  TEKO_SMTP_SENDER: "ne-pas-repondre@exemple.test",
};
try {
  assert.equal(privateSettings(spec, {}), null, "rien fourni : réglage absent");
  assert.equal(privateSettings(spec, full).host, "smtp.exemple.test", "lecture de l'environnement");
  const { TEKO_SMTP_PASS: _omitted, ...partial } = full;
  assert.throws(() => privateSettings(spec, partial), /TEKO_SMTP_PASS/, "réglage incomplet refusé");
  assert.throws(
    () => privateSettings(spec, { ...full, TEKO_SMTP_PASS: 'a"b' }),
    /pass manquant ou invalide/,
    "guillemet refusé",
  );
  writeFileSync(
    file,
    JSON.stringify({ host: "fichier.test", port: 587, user: "u", pass: "p", sender: "s@x.test" }),
  );
  assert.equal(privateSettings(spec, {}).host, "fichier.test", "repli sur le fichier privé");
  assert.equal(privateSettings(spec, full).host, "smtp.exemple.test", "l'environnement prime");
  console.info("Réglages privés : 6 contrôles réussis.");
} finally {
  rmSync(dir, { recursive: true, force: true });
}
