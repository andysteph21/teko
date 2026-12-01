// Connexion A-01 : adresse e-mail (ou numéro hors essai privé), puis code à
// 6 chiffres, directement auprès d'Auth. Après le code, l'invitation
// d'équipe éventuelle est réclamée ; un compte sans rôle d'administration est
// déconnecté aussitôt (1er décembre 2026 : vrais administrateurs par adresse).

import {
  claimAdminInvite,
  signInWithEmailOtp,
  signInWithPhoneOtp,
  signOut,
  verifyEmailOtp,
  verifyPhoneOtp,
} from "@teko/api-client";
import { privateAlpha } from "../../lib/private-alpha";
import { supabase } from "../../lib/supabase";

export type LoginMode = "phone" | "email";

/** Sur l'essai privé, l'équipe se connecte uniquement par adresse e-mail. */
export const phoneLoginAvailable = !privateAlpha;

/** Compte authentifié mais sans rôle d'administration. */
export class NoConsoleAccessError extends Error {
  constructor() {
    super("Cette adresse n’a pas accès à la console.");
    this.name = "NoConsoleAccessError";
  }
}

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

export async function requestLoginCode(mode: LoginMode, identity: string): Promise<void> {
  if (mode === "email") await signInWithEmailOtp(supabase, identity);
  else await signInWithPhoneOtp(supabase, identity);
}

export async function verifyLoginCode(
  mode: LoginMode,
  identity: string,
  code: string,
): Promise<void> {
  if (mode === "email") await verifyEmailOtp(supabase, identity, code);
  else await verifyPhoneOtp(supabase, identity, code);
  const role = await claimAdminInvite(supabase).catch(async (error: unknown) => {
    await signOut(supabase).catch(() => undefined);
    throw error;
  });
  if (!role) {
    await signOut(supabase).catch(() => undefined);
    throw new NoConsoleAccessError();
  }
}
