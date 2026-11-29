// Connexion A-01 : numéro ou adresse e-mail, puis code à 6 chiffres. Sur
// l'essai privé, la passerelle d'accès vérifie le code et rend la session.

import {
  signInWithEmailOtp,
  signInWithPhoneOtp,
  verifyEmailOtp,
  verifyPhoneOtp,
} from "@teko/api-client";
import { alphaRequest, privateAlpha } from "../../lib/private-alpha";
import { supabase } from "../../lib/supabase";

export type LoginMode = "phone" | "email";

export function isValidGabonNational(value: string): boolean {
  return /^\d{8,9}$/.test(value.replace(/\s+/g, ""));
}

export function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

/** Identité envoyée au serveur : E.164 gabonais ou adresse en minuscules. */
export function loginIdentity(mode: LoginMode, raw: string): string {
  return mode === "email" ? raw.trim().toLowerCase() : `+241${raw.replace(/\s+/g, "")}`;
}

/** Demande le code. Sur l'essai privé, un numéro utilise le code du banc : rien ne part. */
export async function requestLoginCode(mode: LoginMode, identity: string): Promise<void> {
  if (mode === "email") {
    if (privateAlpha) await alphaRequest("otp", { email: identity });
    else await signInWithEmailOtp(supabase, identity);
    return;
  }
  if (!privateAlpha) await signInWithPhoneOtp(supabase, identity);
}

export async function verifyLoginCode(
  mode: LoginMode,
  identity: string,
  code: string,
): Promise<void> {
  if (privateAlpha) {
    const session = await alphaRequest<{ access_token: string; refresh_token: string }>(
      "login",
      mode === "email" ? { email: identity, code } : { phone: identity, code },
    );
    const { error } = await supabase.auth.setSession(session);
    if (error) throw error;
    return;
  }
  if (mode === "email") await verifyEmailOtp(supabase, identity, code);
  else await verifyPhoneOtp(supabase, identity, code);
}
