import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../../lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: () => Promise.resolve({ data: { session: { user: { id: "admin-1" } } } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
  },
}));
vi.mock("@teko/api-client", () => ({
  getProfile: vi.fn(),
  listProfiles: vi.fn(),
  listAdminInvites: vi.fn(),
  inviteAdminEmail: vi.fn().mockResolvedValue({}),
  cancelAdminInvite: vi.fn().mockResolvedValue(undefined),
  revokeAdmin: vi.fn().mockResolvedValue(undefined),
  TekoApiError: class extends Error {
    code = "unknown";
  },
}));

import {
  cancelAdminInvite,
  getProfile,
  inviteAdminEmail,
  listAdminInvites,
  listProfiles,
  revokeAdmin,
} from "@teko/api-client";
import { TeamTab } from "./team-tab";

const superadmin = {
  id: "admin-1",
  full_name: "Serge O.",
  phone: null,
  email: "serge@tekomove.com",
  role: "admin",
  admin_role: "superadmin",
  last_seen_at: new Date().toISOString(),
} as any;

const ops = {
  ...superadmin,
  id: "admin-2",
  full_name: "Awa M.",
  email: "awa@tekomove.com",
  admin_role: "ops",
} as any;

const pendingInvite = {
  id: "inv-1",
  phone: null,
  email: "finance@tekomove.com",
  admin_role: "finance",
  accepted_at: null,
  accepted_by: null,
  invited_by: "admin-1",
  created_at: "2026-08-17T09:15:51Z",
  expires_at: "2099-01-01T00:00:00Z",
} as any;

function renderTab() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <TeamTab />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getProfile).mockResolvedValue(superadmin);
  vi.mocked(listProfiles).mockResolvedValue([superadmin, ops]);
  vi.mocked(listAdminInvites).mockResolvedValue([pendingInvite]);
});

describe("A-08 équipe", () => {
  it("liste les comptes admin et les invitations en attente", async () => {
    renderTab();
    expect(await screen.findByText(/Serge O\./)).toBeDefined();
    expect(await screen.findByText("Invitation envoyée")).toBeDefined();
    expect(screen.getByText(/1 invitation en attente/)).toBeDefined();
  });

  it("affiche les adresses des membres et des invitations", async () => {
    renderTab();
    expect(await screen.findByText("serge@tekomove.com")).toBeDefined();
    expect(screen.getByText("finance@tekomove.com")).toBeDefined();
  });

  it("invitation superadmin : adresse en minuscules et rôle transmis", async () => {
    renderTab();
    const email = await screen.findByTestId("invite-email");
    await waitFor(() => expect((email as HTMLInputElement).disabled).toBe(false));
    fireEvent.change(email, { target: { value: " Compta@Tekomove.com " } });
    fireEvent.click(screen.getByTestId("invite-role-finance"));
    fireEvent.click(screen.getByTestId("invite-submit"));
    await waitFor(() =>
      expect(inviteAdminEmail).toHaveBeenCalledWith(
        expect.anything(),
        "compta@tekomove.com",
        "finance",
      ),
    );
    expect(await screen.findByText("Invitation envoyée.")).toBeDefined();
  });

  it("retirer un membre demande une confirmation, jamais pour soi-même", async () => {
    renderTab();
    const button = await screen.findByTestId("revoke-admin-2");
    expect(screen.queryByTestId("revoke-admin-1")).toBeNull();
    fireEvent.click(button);
    expect(revokeAdmin).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText("Confirmer ?"));
    await waitFor(() => expect(revokeAdmin).toHaveBeenCalledWith(expect.anything(), "admin-2"));
  });

  it("annuler une invitation en attente", async () => {
    renderTab();
    fireEvent.click(await screen.findByTestId("cancel-inv-1"));
    fireEvent.click(screen.getByText("Confirmer ?"));
    await waitFor(() => expect(cancelAdminInvite).toHaveBeenCalledWith(expect.anything(), "inv-1"));
  });

  it("un membre non superadmin ne voit ni retrait ni annulation", async () => {
    vi.mocked(getProfile).mockResolvedValue(ops);
    renderTab();
    expect(await screen.findByText("finance@tekomove.com")).toBeDefined();
    expect(screen.queryByTestId("cancel-inv-1")).toBeNull();
    expect(screen.queryByTestId("revoke-admin-1")).toBeNull();
  });
});
