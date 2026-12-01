import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const replace = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));
vi.mock("../../lib/supabase", () => ({ supabase: {} }));
vi.mock("@teko/api-client", () => ({
  claimAdminInvite: vi.fn().mockResolvedValue("ops"),
  signInWithPhoneOtp: vi.fn().mockResolvedValue(undefined),
  verifyPhoneOtp: vi.fn().mockResolvedValue({}),
  signInWithEmailOtp: vi.fn().mockResolvedValue(undefined),
  verifyEmailOtp: vi.fn().mockResolvedValue({}),
  signOut: vi.fn().mockResolvedValue(undefined),
  TekoApiError: class extends Error {
    constructor(
      readonly code: string,
      message = code,
    ) {
      super(message);
    }
  },
}));

import {
  claimAdminInvite,
  signInWithEmailOtp,
  signInWithPhoneOtp,
  signOut,
  TekoApiError,
  verifyEmailOtp,
  verifyPhoneOtp,
} from "@teko/api-client";
import { LoginCard } from "./login-card";

async function submitEmailAndCode(address: string, code: string) {
  fireEvent.change(screen.getByTestId("login-email"), { target: { value: address } });
  fireEvent.click(screen.getByTestId("login-submit"));
  fireEvent.change(await screen.findByTestId("login-otp"), { target: { value: code } });
  fireEvent.click(screen.getByTestId("login-submit"));
}

describe("A-01 connexion", () => {
  beforeEach(() => vi.clearAllMocks());

  it("par e-mail par défaut : adresse en minuscules, code vérifié, rôle réclamé", async () => {
    render(<LoginCard />);
    await submitEmailAndCode(" Equipe@Exemple.Test ", "654321");
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/dashboard"));
    expect(signInWithEmailOtp).toHaveBeenCalledWith(expect.anything(), "equipe@exemple.test");
    expect(verifyEmailOtp).toHaveBeenCalledWith(expect.anything(), "equipe@exemple.test", "654321");
    expect(claimAdminInvite).toHaveBeenCalled();
    expect(signOut).not.toHaveBeenCalled();
  });

  it("compte sans rôle d'administration : déconnecté et message clair", async () => {
    vi.mocked(claimAdminInvite).mockResolvedValueOnce(null);
    render(<LoginCard />);
    await submitEmailAndCode("passager@exemple.test", "111111");
    expect(await screen.findByText("Cette adresse n’a pas accès à la console.")).toBeDefined();
    expect(signOut).toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });

  it("adresse non invitée : refus annoncé dès la demande de code", async () => {
    vi.mocked(signInWithEmailOtp).mockRejectedValueOnce(
      new TekoApiError("invite_required", "Invitation alpha requise"),
    );
    render(<LoginCard />);
    fireEvent.change(screen.getByTestId("login-email"), {
      target: { value: "inconnu@exemple.test" },
    });
    fireEvent.click(screen.getByTestId("login-submit"));
    expect(await screen.findByText("Cette adresse n’est pas invitée dans l’équipe.")).toBeDefined();
    expect(screen.queryByTestId("login-otp")).toBeNull();
  });

  it("par e-mail : bouton inerte tant que l'adresse est invalide", () => {
    render(<LoginCard />);
    fireEvent.change(screen.getByTestId("login-email"), { target: { value: "pas-une-adresse" } });
    expect((screen.getByTestId("login-submit") as HTMLButtonElement).disabled).toBe(true);
  });

  it("hors essai privé : numéro national normalisé en +241 puis code vérifié", async () => {
    render(<LoginCard />);
    fireEvent.click(screen.getByTestId("login-switch-mode"));
    fireEvent.change(screen.getByTestId("login-phone"), { target: { value: "06 55 21 09" } });
    fireEvent.click(screen.getByTestId("login-submit"));
    await waitFor(() =>
      expect(signInWithPhoneOtp).toHaveBeenCalledWith(expect.anything(), "+24106552109"),
    );
    fireEvent.change(await screen.findByTestId("login-otp"), { target: { value: "123456" } });
    fireEvent.click(screen.getByTestId("login-submit"));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/dashboard"));
    expect(verifyPhoneOtp).toHaveBeenCalledWith(expect.anything(), "+24106552109", "123456");
  });

  it("bouton inerte tant que le numéro est invalide", () => {
    render(<LoginCard />);
    fireEvent.click(screen.getByTestId("login-switch-mode"));
    fireEvent.change(screen.getByTestId("login-phone"), { target: { value: "12" } });
    expect((screen.getByTestId("login-submit") as HTMLButtonElement).disabled).toBe(true);
  });
});
