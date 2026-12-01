import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  role: "ops",
  list: vi.fn(),
  update: vi.fn(),
  updateEmail: vi.fn(),
}));
vi.mock("@teko/api-client", () => ({
  listAlphaInvites: () => mocks.list(),
  setAlphaInvite: (_client: unknown, input: unknown) => mocks.update(input),
  setAlphaInviteEmail: (_client: unknown, input: unknown) => mocks.updateEmail(input),
}));
vi.mock("../../lib/supabase", () => ({ supabase: {} }));
vi.mock("../shell/use-session", () => ({
  useSession: () => ({ session: { user: { id: "ops" } } }),
}));
vi.mock("../shell/use-admin-profile", () => ({
  useAdminProfile: () => ({ adminRole: mocks.role }),
}));

import { AlphaInvitations } from "./alpha-invitations";

function setup() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AlphaInvitations />
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.role = "ops";
  mocks.list.mockResolvedValue([
    { id: "invite", phone: "24107000001", email: null, role: "client", is_active: true },
    { id: "awa", phone: null, email: "awa@exemple.ga", role: "client", is_active: true },
    { id: "moussa", phone: null, email: "moussa@exemple.ga", role: "driver", is_active: true },
    { id: "lea", phone: null, email: "lea@exemple.ga", role: "driver", is_active: false },
  ]);
  mocks.update.mockResolvedValue({});
  mocks.updateEmail.mockResolvedValue({});
});
it("Ops retire l'invitation exacte par le serveur et n'envoie aucun SMS", async () => {
  setup();
  fireEvent.click((await screen.findAllByText("Retirer l’invitation"))[0] as HTMLElement);
  await waitFor(() =>
    expect(mocks.update).toHaveBeenCalledWith({
      phone: "24107000001",
      role: "client",
      active: false,
    }),
  );
  expect(screen.getByText(/n’envoie aucun SMS/)).toBeDefined();
});
it("Finance ne charge ni ne gère la liste d'invitations", () => {
  mocks.role = "finance";
  setup();
  expect(screen.queryByTestId("alpha-emails")).toBeNull();
  expect(mocks.list).not.toHaveBeenCalled();
});
it("plusieurs adresses collées d'un coup sont invitées avec le rôle choisi", async () => {
  setup();
  fireEvent.change(screen.getByTestId("alpha-emails"), {
    target: { value: "Bilal@Exemple.ga, chloe@exemple.ga\npas-une-adresse" },
  });
  expect(screen.getByText(/ignorée : pas-une-adresse/)).toBeDefined();
  fireEvent.change(screen.getByTestId("alpha-emails-role"), { target: { value: "driver" } });
  fireEvent.click(screen.getByText("Inviter ces 2 adresses"));
  await waitFor(() => expect(mocks.updateEmail).toHaveBeenCalledTimes(2));
  expect(mocks.updateEmail).toHaveBeenCalledWith({
    email: "bilal@exemple.ga",
    role: "driver",
    active: true,
  });
  expect(await screen.findByText("2 adresses invitées.")).toBeDefined();
});
it("les chauffeurs filtrés et cochés d'un coup sont retirés, sans toucher aux déjà retirés", async () => {
  setup();
  await screen.findByText(/moussa@exemple.ga/);
  fireEvent.click(screen.getByText("Chauffeurs"));
  expect(screen.queryByText(/awa@exemple.ga/)).toBeNull();
  fireEvent.click(screen.getByTestId("alpha-select-all"));
  expect(screen.getByText("2 sélectionnés")).toBeDefined();
  fireEvent.click(screen.getByTestId("alpha-bulk-revoke"));
  await waitFor(() =>
    expect(mocks.updateEmail).toHaveBeenCalledWith({
      email: "moussa@exemple.ga",
      role: "driver",
      active: false,
    }),
  );
  expect(mocks.updateEmail).toHaveBeenCalledTimes(1);
});
it("la recherche restreint la liste et la sélection", async () => {
  setup();
  await screen.findByText(/awa@exemple.ga/);
  fireEvent.change(screen.getByTestId("alpha-search"), { target: { value: "awa" } });
  expect(screen.getByText("1 invitation")).toBeDefined();
  fireEvent.click(screen.getByLabelText("Sélectionner awa@exemple.ga"));
  fireEvent.click(screen.getByTestId("alpha-bulk-revoke"));
  await waitFor(() =>
    expect(mocks.updateEmail).toHaveBeenCalledWith({
      email: "awa@exemple.ga",
      role: "client",
      active: false,
    }),
  );
});
