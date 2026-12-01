"use client";

// Formulaire d'invitation (A-08, panneau droit) — adresse e-mail + rôle,
// RPC invite_admin_email (1er décembre 2026 : vrais administrateurs par
// adresse). Superadmin uniquement (garde réelle en base).

import { TekoApiError } from "@teko/api-client";
import type { DbEnum } from "@teko/types";
import { type FormEvent, useState } from "react";
import { useInviteAdmin } from "./use-settings";

const ROLE_OPTIONS: { id: DbEnum<"admin_role">; label: string; hint: string }[] = [
  { id: "ops", label: "Ops", hint: "KYC, utilisateurs, litiges" },
  { id: "carto", label: "Carto", hint: "Repères, routes, zones" },
  { id: "finance", label: "Finance", hint: "Soldes, règlements, réconciliation" },
  { id: "superadmin", label: "Superadmin", hint: "Tout + paramètres et équipe" },
];

function inviteErrorMessage(caught: unknown): string {
  if (caught instanceof TekoApiError) {
    if (caught.code === "superadmin_only" || caught.code === "not_authorized") {
      return "Réservé au superadmin.";
    }
    if (caught.code === "already_admin") return "Cette adresse fait déjà partie de l’équipe.";
    if (caught.code === "network") return "Connexion impossible. Vérifiez le réseau.";
  }
  return "Invitation refusée. Vérifiez l’adresse puis réessayez.";
}

export function InviteForm({ disabled }: { disabled: boolean }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<DbEnum<"admin_role">>("ops");
  const [sent, setSent] = useState(false);
  const mutation = useInviteAdmin();
  const valid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setSent(false);
    mutation.mutate(
      { email: email.trim().toLowerCase(), role },
      {
        onSuccess: () => {
          setSent(true);
          setEmail("");
        },
      },
    );
  };

  return (
    <form
      onSubmit={submit}
      className="flex h-fit flex-col gap-3 rounded-[14px] border border-neutral-200 bg-neutral-0 p-4"
    >
      <h2 className="text-[13.5px] font-bold">Inviter un membre</h2>
      <EmailField email={email} onChange={setEmail} disabled={disabled} />
      <RolePicker role={role} onChange={setRole} disabled={disabled} />
      <button
        type="submit"
        data-testid="invite-submit"
        disabled={disabled || !valid || mutation.isPending}
        className="h-[42px] rounded-[16px] bg-gradient-to-br from-brand-700 to-client-accent text-[13px] font-bold text-neutral-0 shadow-lg shadow-brand-700/35 disabled:opacity-50"
      >
        Envoyer l'invitation
      </button>
      {disabled ? (
        <p className="text-xs font-semibold text-neutral-500">Réservé au superadmin</p>
      ) : null}
      {sent ? <p className="text-xs font-semibold text-success-dark">Invitation envoyée.</p> : null}
      {mutation.isError ? (
        <p className="text-xs font-semibold text-error">{inviteErrorMessage(mutation.error)}</p>
      ) : null}
      <p className="rounded-[10px] bg-neutral-100 p-3 text-[11px] leading-relaxed text-neutral-500">
        <strong className="text-neutral-700">Gardes en base :</strong> la personne se connecte sur
        la page de connexion de la console avec un code reçu à cette adresse ; aucun droit avant
        vérification. L’invitation expire après 7 jours. Seul un superadmin attribue ou retire un
        rôle, et personne ne peut se retirer soi-même.
      </p>
    </form>
  );
}

interface EmailFieldProps {
  email: string;
  onChange: (value: string) => void;
  disabled: boolean;
}

function EmailField({ email, onChange, disabled }: EmailFieldProps) {
  return (
    <div>
      <label className="mb-1.5 block text-xs font-semibold" htmlFor="invite-email">
        Adresse e-mail
      </label>
      <input
        id="invite-email"
        data-testid="invite-email"
        type="email"
        autoComplete="off"
        className="h-[42px] w-full rounded-[10px] bg-neutral-100 px-3 text-sm outline-none"
        placeholder="prenom@tekomove.com"
        disabled={disabled}
        value={email}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

interface RolePickerProps {
  role: DbEnum<"admin_role">;
  onChange: (role: DbEnum<"admin_role">) => void;
  disabled: boolean;
}

function RolePicker({ role, onChange, disabled }: RolePickerProps) {
  return (
    <fieldset>
      <legend className="mb-1.5 block text-xs font-semibold">Rôle</legend>
      <div className="flex flex-col gap-1.5">
        {ROLE_OPTIONS.map((option) => (
          <label
            key={option.id}
            className={`flex cursor-pointer items-center gap-2.5 rounded-xl border-[1.5px] px-3 py-2 ${
              role === option.id ? "border-client-accent bg-brand-50/40" : "border-neutral-200"
            } ${disabled ? "opacity-60" : ""}`}
          >
            <input
              type="radio"
              name="invite-role"
              data-testid={`invite-role-${option.id}`}
              className="accent-client-accent"
              checked={role === option.id}
              disabled={disabled}
              onChange={() => onChange(option.id)}
            />
            <span>
              <span className="block text-[12.5px] font-bold">{option.label}</span>
              <span className="block text-[10.5px] text-neutral-500">{option.hint}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
