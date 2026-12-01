// Déclare le PREMIER superadmin par adresse e-mail sur l'essai distant :
// compte créé sans mot de passe, rôle posé par le service. L'adresse vient de
// l'environnement, jamais du dépôt :
//   TEKO_ADMIN_EMAIL=… node tools/alpha-remote/add-admin.mjs superadmin
// Les membres suivants s'invitent dans la console (Paramètres → Équipe) et se
// connectent sur /admin/login par code e-mail, sans mot de passe de passerelle
// (1er décembre 2026).
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { parseEnv } from "node:util";

const ROLES = ["ops", "carto", "finance", "superadmin"];
const role = process.argv[2];
// Variable fournie à la commande (coffre Infisical), absente de la configuration du dépôt.
const env = process.env;
const email = (env.TEKO_ADMIN_EMAIL ?? "").trim().toLowerCase();
if (!ROLES.includes(role)) throw new Error(`Rôle attendu : ${ROLES.join(", ")}`);
if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email) || email.length > 254) {
  throw new Error("TEKO_ADMIN_EMAIL : adresse absente ou invalide");
}

const root = resolve(import.meta.dirname, "../..");
const workdir = resolve(root, ".local/alpha-remote");
const require = createRequire(resolve(root, "supabase/tests/e2e/package.json"));
const { createClient } = require("@supabase/supabase-js");
const { Client } = require("pg");
const status = parseEnv(
  execFileSync("supabase", ["status", "--workdir", workdir, "-o", "env"], { encoding: "utf8" }),
);
if (status.API_URL !== "http://127.0.0.1:58421" || !status.DB_URL?.includes(":58422/")) {
  throw new Error("Essai distant isolé requis");
}
const poolPath = resolve(workdir, "alpha-admin.json");
const pool = JSON.parse(readFileSync(poolPath, "utf8"));
const taken = pool.operators[role];
if (taken && taken !== email)
  throw new Error(`Opérateur ${role} déjà déclaré : le retirer d'abord`);

const db = new Client({ connectionString: status.DB_URL });
await db.connect();
try {
  const existing = await db.query(
    "select id from auth.users where lower(email)=$1 and deleted_at is null",
    [email],
  );
  let id = existing.rows[0]?.id;
  if (!id) {
    const admin = createClient(status.API_URL, status.SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const created = await admin.auth.admin.createUser({ email, email_confirm: true });
    if (created.error) throw created.error;
    id = created.data.user.id;
  }
  await db.query("begin");
  await db.query("set local teko.service='on'");
  const updated = await db.query(
    "update public.profiles set role='admin', admin_role=$2::public.admin_role where id=$1",
    [id, role],
  );
  if (updated.rowCount !== 1) throw new Error("Profil introuvable après création du compte");
  await db.query("commit");
} catch (error) {
  await db.query("rollback").catch(() => undefined);
  throw error;
} finally {
  await db.end();
}
pool.operators[role] = email;
writeFileSync(poolPath, `${JSON.stringify(pool, null, 2)}\n`, { mode: 0o600 });
console.info(`Administrateur ${role} déclaré. Passerelle à redémarrer ; mot de passe à poser.`);
