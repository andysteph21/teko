import { describe, expect, it, vi } from "vitest";
import { cancelAdminInvite, claimAdminInvite, inviteAdminEmail, revokeAdmin } from "./admin-team";
import type { TekoClient } from "./client";

const clientWith = (data: unknown, error: unknown = null) => {
  const rpc = vi.fn().mockResolvedValue({ data, error });
  return { rpc, client: { rpc } as unknown as TekoClient };
};

describe("équipe d'administration par adresse", () => {
  it("invite une adresse normalisée avec son rôle", async () => {
    const { rpc, client } = clientWith({ id: "inv" });
    await inviteAdminEmail(client, " Compta@Tekomove.com ", "finance");
    expect(rpc).toHaveBeenCalledWith("invite_admin_email", {
      p_email: "compta@tekomove.com",
      p_role: "finance",
    });
  });

  it("une adresse déjà membre devient un code stable", async () => {
    const { client } = clientWith(null, {
      code: "23505",
      message: "Cette adresse est déjà membre de l’équipe",
    });
    await expect(inviteAdminEmail(client, "a@b.ga", "ops")).rejects.toMatchObject({
      code: "already_admin",
    });
  });

  it("annulation et retrait passent par leurs RPC", async () => {
    const { rpc, client } = clientWith(null);
    await cancelAdminInvite(client, "inv-1");
    await revokeAdmin(client, "user-1");
    expect(rpc).toHaveBeenCalledWith("cancel_admin_invite", { p_invite: "inv-1" });
    expect(rpc).toHaveBeenCalledWith("revoke_admin", { p_user: "user-1" });
  });

  it("la réclamation renvoie le rôle, ou null sans accès", async () => {
    expect(await claimAdminInvite(clientWith("ops").client)).toBe("ops");
    expect(await claimAdminInvite(clientWith(null).client)).toBeNull();
    await expect(
      claimAdminInvite(
        clientWith(null, {
          code: "42501",
          message: "Ce compte chauffeur ne peut pas devenir administrateur",
        }).client,
      ),
    ).rejects.toMatchObject({ code: "driver_cannot_be_admin" });
  });
});
