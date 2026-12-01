// Équipe d'administration par adresse e-mail (1er décembre 2026) : le
// superadmin invite une adresse, la personne la réclame après vérification
// du code, et seul le superadmin retire un membre — jamais lui-même.

import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { beforeAll, describe, expect, it } from "vitest";
import { ANON_KEY, API_URL, type TestUser, admin, createUser, serviceSql } from "./helpers";

let superadmin: TestUser;
let ops: TestUser;
beforeAll(async () => {
  superadmin = await createUser({ role: "admin", adminRole: "superadmin" });
  ops = await createUser({ role: "admin", adminRole: "ops" });
});

const newAddress = () => `e2e-admin-${randomUUID()}@test.teko.ga`;

/** Compte e-mail confirmé (comme après le code) et session réelle. */
async function signedIn(email: string) {
  const password = "e2e-Passw0rd!";
  const created = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error) throw created.error;
  const client = createClient(API_URL, ANON_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return { id: created.data.user.id, client };
}

const profileOf = async (id: string) =>
  (await serviceSql("select role, admin_role from public.profiles where id = $1", [id])).rows[0];

describe("invitation d'un administrateur par adresse", () => {
  it("le superadmin invite ; l'adresse vérifiée réclame son rôle une seule fois", async () => {
    const email = newAddress();
    const invite = await superadmin.client.rpc("invite_admin_email", {
      p_email: ` ${email.toUpperCase()} `,
      p_role: "finance",
    });
    expect(invite.error).toBeNull();
    expect(invite.data.email).toBe(email);
    expect(invite.data.phone).toBeNull();

    const member = await signedIn(email);
    expect((await profileOf(member.id)).role).toBe("client");
    const claim = await member.client.rpc("claim_admin_invite");
    expect(claim.error).toBeNull();
    expect(claim.data).toBe("finance");
    expect(await profileOf(member.id)).toEqual({ role: "admin", admin_role: "finance" });

    const again = await member.client.rpc("claim_admin_invite");
    expect(again.data).toBe("finance");
    const audit = await serviceSql(
      "select count(*)::int as n from public.audit_log where action = 'admin_invite_claimed' and entity_id = $1",
      [member.id],
    );
    expect(audit.rows[0].n).toBe(1);
  });

  it("ré-inviter une adresse en attente change son rôle sans doublon", async () => {
    const email = newAddress();
    const first = await superadmin.client.rpc("invite_admin_email", { p_email: email, p_role: "ops" });
    const second = await superadmin.client.rpc("invite_admin_email", { p_email: email, p_role: "carto" });
    expect(second.data.id).toBe(first.data.id);
    expect(second.data.admin_role).toBe("carto");
  });

  it("seul le superadmin invite ; adresse invalide ou déjà membre refusée", async () => {
    const byOps = await ops.client.rpc("invite_admin_email", { p_email: newAddress(), p_role: "ops" });
    expect(byOps.error?.code).toBe("42501");
    const bad = await superadmin.client.rpc("invite_admin_email", { p_email: "pas-une-adresse", p_role: "ops" });
    expect(bad.error?.code).toBe("22023");
    const member = await superadmin.client.rpc("invite_admin_email", { p_email: ops.email, p_role: "ops" });
    expect(member.error?.code).toBe("23505");
  });

  it("sans invitation, ou adresse non vérifiée, la réclamation ne donne rien", async () => {
    const stranger = await signedIn(newAddress());
    const none = await stranger.client.rpc("claim_admin_invite");
    expect(none.error).toBeNull();
    expect(none.data).toBeNull();
    expect((await profileOf(stranger.id)).role).toBe("client");

    // Adresse dont la vérification est retirée après l'ouverture de session.
    const email = newAddress();
    await superadmin.client.rpc("invite_admin_email", { p_email: email, p_role: "ops" });
    const unverified = await signedIn(email);
    await serviceSql("update auth.users set email_confirmed_at = null where id = $1", [unverified.id]);
    expect((await unverified.client.rpc("claim_admin_invite")).data).toBeNull();
    expect((await profileOf(unverified.id)).role).toBe("client");
  });

  it("une invitation expirée ou annulée ne se réclame plus", async () => {
    const expiredEmail = newAddress();
    await superadmin.client.rpc("invite_admin_email", { p_email: expiredEmail, p_role: "ops" });
    await serviceSql("update public.admin_invites set expires_at = now() where email = $1", [expiredEmail]);
    const late = await signedIn(expiredEmail);
    expect((await late.client.rpc("claim_admin_invite")).data).toBeNull();

    const cancelledEmail = newAddress();
    const invite = await superadmin.client.rpc("invite_admin_email", { p_email: cancelledEmail, p_role: "ops" });
    expect((await ops.client.rpc("cancel_admin_invite", { p_invite: invite.data.id })).error?.code).toBe("42501");
    expect((await superadmin.client.rpc("cancel_admin_invite", { p_invite: invite.data.id })).error).toBeNull();
    const cancelled = await signedIn(cancelledEmail);
    expect((await cancelled.client.rpc("claim_admin_invite")).data).toBeNull();
  });

  it("un compte chauffeur n'est jamais converti en administrateur", async () => {
    const driver = await createUser({ role: "driver", emailOnly: true });
    await superadmin.client.rpc("invite_admin_email", { p_email: driver.email, p_role: "ops" });
    const claim = await driver.client.rpc("claim_admin_invite");
    expect(claim.error?.code).toBe("42501");
    expect((await profileOf(driver.id)).role).toBe("driver");
  });

  it("la garde de création de compte laisse passer une adresse d'administrateur invitée", async () => {
    const email = newAddress();
    const gate = () =>
      serviceSql("select public.alpha_before_user_created($1::jsonb) as r", [
        JSON.stringify({ user: { email: email.toUpperCase() } }),
      ]);
    expect((await gate()).rows[0].r.error.http_code).toBe(403);
    await superadmin.client.rpc("invite_admin_email", { p_email: email, p_role: "ops" });
    expect((await gate()).rows[0].r).toEqual({});
    await serviceSql("update public.admin_invites set expires_at = now() where email = $1", [email]);
    expect((await gate()).rows[0].r.error.http_code).toBe(403);
  });
});

describe("retrait d'un membre de l'équipe", () => {
  it("le superadmin retire un membre, qui perd aussitôt l'accès aux données", async () => {
    const member = await createUser({ role: "admin", adminRole: "ops" });
    const invite = await superadmin.client.rpc("invite_admin_email", { p_email: newAddress(), p_role: "ops" });
    const visible = () => member.client.from("admin_invites").select("id").eq("id", invite.data.id);
    expect((await visible()).data).toHaveLength(1);
    expect((await ops.client.rpc("revoke_admin", { p_user: member.id })).error?.code).toBe("42501");
    expect((await superadmin.client.rpc("revoke_admin", { p_user: member.id })).error).toBeNull();
    expect(await profileOf(member.id)).toEqual({ role: "client", admin_role: null });
    expect((await visible()).data).toHaveLength(0);
  });

  it("personne ne se retire soi-même", async () => {
    const self = await superadmin.client.rpc("revoke_admin", { p_user: superadmin.id });
    expect(self.error?.code).toBe("42501");
    expect((await profileOf(superadmin.id)).admin_role).toBe("superadmin");
  });
});
