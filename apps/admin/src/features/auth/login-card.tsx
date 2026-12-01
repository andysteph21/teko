"use client";

// Carte de connexion A-01 : adresse e-mail (numéro hors essai privé) → code
// à 6 chiffres, mêmes appels que les apps mobiles, puis contrôle du rôle.

import { TekoApiError } from "@teko/api-client";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { CodeField, EmailField, PhoneField } from "./login-fields";
import {
  isValidEmail,
  isValidGabonNational,
  type LoginMode,
  loginIdentity,
  NoConsoleAccessError,
  phoneLoginAvailable,
  requestLoginCode,
  verifyLoginCode,
} from "./login-flow";

const DEV_DEFAULT_NATIONAL = process.env.NODE_ENV === "development" ? "07000003" : "";

function intro(mode: LoginMode): string {
  if (mode === "email")
    return "Accès réservé à l’équipe Teko. Vérification par code reçu par e-mail.";
  return "Accès réservé à l'équipe Teko. Vérification par code SMS.";
}

/** Message affiché pour un échec, sans jamais comparer de texte serveur. */
export function loginErrorMessage(caught: unknown): string {
  if (caught instanceof NoConsoleAccessError) return caught.message;
  if (!(caught instanceof TekoApiError)) return "Échec de la vérification. Réessayez.";
  switch (caught.code) {
    case "network":
      return "Connexion impossible. Vérifiez le réseau.";
    case "invite_required":
      return "Cette adresse n’est pas invitée dans l’équipe.";
    case "driver_cannot_be_admin":
      return "Cette adresse est celle d’un compte chauffeur : utilisez une autre adresse.";
    default:
      return "Échec de la vérification. Réessayez.";
  }
}

function useLogin() {
  const router = useRouter();
  const [mode, setMode] = useState<LoginMode>("email");
  const [step, setStep] = useState<"identity" | "otp">("identity");
  const [national, setNational] = useState(DEV_DEFAULT_NATIONAL);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const identity = loginIdentity(mode, mode === "email" ? email : national);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (step === "identity") {
        await requestLoginCode(mode, identity);
        setStep("otp");
      } else {
        await verifyLoginCode(mode, identity, code.trim());
        router.replace("/dashboard");
      }
    } catch (caught) {
      setError(loginErrorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  const switchMode = () => {
    setMode(mode === "email" ? "phone" : "email");
    setStep("identity");
    setCode("");
    setError(null);
  };
  const identityValid = mode === "email" ? isValidEmail(email) : isValidGabonNational(national);
  const valid = step === "identity" ? identityValid : code.trim().length === 6;
  const fields = { national, setNational, email, setEmail, code, setCode };
  return { mode, step, identity, busy, error, valid, submit, switchMode, ...fields };
}

export function LoginCard() {
  const login = useLogin();
  const identityField =
    login.mode === "email" ? (
      <EmailField value={login.email} onChange={login.setEmail} />
    ) : (
      <PhoneField value={login.national} onChange={login.setNational} />
    );

  return (
    <form
      onSubmit={login.submit}
      className="w-[380px] max-w-full rounded-[20px] border border-neutral-200 bg-neutral-0 p-8 shadow-xl"
    >
      <h2 className="mb-1 text-[22px] font-bold text-brand-900">Connexion</h2>
      <p className="mb-6 text-[13.5px] text-neutral-500">{intro(login.mode)}</p>
      {login.step === "identity" ? (
        identityField
      ) : (
        <CodeField value={login.code} onChange={login.setCode} sentTo={login.identity} />
      )}
      {login.error ? (
        <p className="mb-3 text-[12.5px] font-semibold text-error">{login.error}</p>
      ) : null}
      <button
        type="submit"
        data-testid="login-submit"
        disabled={!login.valid || login.busy}
        className="h-12 w-full rounded-[20px] bg-gradient-to-br from-brand-700 to-client-accent text-base font-semibold text-neutral-0 shadow-lg shadow-brand-700/35 disabled:opacity-50"
      >
        {login.step === "otp" ? "Se connecter" : "Recevoir le code"}
      </button>
      {phoneLoginAvailable ? (
        <button
          type="button"
          data-testid="login-switch-mode"
          onClick={login.switchMode}
          className="mt-3 w-full text-[13px] font-semibold text-brand-700"
        >
          {login.mode === "email" ? "Se connecter avec un numéro" : "Se connecter par e-mail"}
        </button>
      ) : null}
      <p className="mt-4 text-xs leading-relaxed text-neutral-500">
        Chaque connexion et chaque action sensible sont inscrites au journal d'audit. Les rôles et
        accès sont gérés par un superadmin.
      </p>
    </form>
  );
}
