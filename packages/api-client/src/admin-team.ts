// Équipe d'administration par adresse e-mail (1er décembre 2026) : invitation
// par le superadmin, réclamation après vérification du code, retrait.

import type { DbEnum, TableRow } from "@teko/types";
import { normalizeEmail } from "./auth";
import type { TekoClient } from "./client";
import { unwrap } from "./errors";

export async function inviteAdminEmail(
  client: TekoClient,
  email: string,
  role: DbEnum<"admin_role">,
): Promise<TableRow<"admin_invites">> {
  return unwrap(
    await client.rpc("invite_admin_email", { p_email: normalizeEmail(email), p_role: role }),
  ) as TableRow<"admin_invites">;
}

export async function cancelAdminInvite(client: TekoClient, inviteId: string): Promise<void> {
  unwrap(await client.rpc("cancel_admin_invite", { p_invite: inviteId }));
}

/** Après vérification du code : pose le rôle d'une invitation en attente.
 *  Renvoie le rôle d'administration du compte, ou null sans accès. */
export async function claimAdminInvite(client: TekoClient): Promise<DbEnum<"admin_role"> | null> {
  return unwrap(await client.rpc("claim_admin_invite")) ?? null;
}

/** Retire un membre de l'équipe (superadmin, jamais soi-même). */
export async function revokeAdmin(client: TekoClient, userId: string): Promise<void> {
  unwrap(await client.rpc("revoke_admin", { p_user: userId }));
}
