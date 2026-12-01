"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { listAlphaInvites, setAlphaInvite, setAlphaInviteEmail } from "@teko/api-client";
import { type FormEvent, useState } from "react";
import { alphaRequest, privateAlpha } from "../../lib/private-alpha";
import { supabase } from "../../lib/supabase";
import { useAdminProfile } from "../shell/use-admin-profile";
import { useSession } from "../shell/use-session";
import { AlphaEmailInvite } from "./alpha-email-invite";
import { AlphaInviteList, type InviteChange } from "./alpha-invite-list";

const syntheticAccounts = privateAlpha && process.env.NEXT_PUBLIC_TEKO_SYNTHETIC_TESTERS === "true";
const fixedCampaign =
  syntheticAccounts && process.env.NEXT_PUBLIC_TEKO_SYNTHETIC_CAMPAIGN === "true";
const invitationIntro = fixedCampaign
  ? "Les comptes de la campagne sont prêts. Affichez le code du testeur et transmettez-le en privé."
  : syntheticAccounts
    ? "Créez une invitation avec un numéro fictif réservé. Aucun SMS n’est envoyé."
    : "Collez les adresses e-mail des testeurs. L’invitation autorise leur inscription par code e-mail et n’envoie aucun SMS.";

type TestInvitation = { phone: string; role: "client" | "driver"; code: string };

function InvitationCredentials({
  credentials,
  hide,
}: {
  credentials: TestInvitation;
  hide: () => void;
}) {
  return (
    <div role="status" className="my-2 rounded border border-neutral-200 p-2 text-sm">
      <p>À envoyer en privé au testeur</p>
      <p>
        <a href="/install" className="underline">
          {window.location.origin}/install
        </a>
      </p>
      <p>Numéro d’essai sur le site · +{credentials.phone}</p>
      <p>Dans l’application · {credentials.phone.slice(3)}</p>
      <p>Code d’essai · {credentials.code}</p>
      <button type="button" className="underline" onClick={hide}>
        Masquer le code
      </button>
    </div>
  );
}

function useTestInvitation(token: string | undefined, show: (value: TestInvitation) => void) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: (input: { role: "client" | "driver"; phone?: string }) =>
      alphaRequest<TestInvitation>("testers", input, token),
    onSuccess: (result) => {
      show(result);
      return Promise.all([
        cache.invalidateQueries({ queryKey: ["alpha-invites"] }),
        cache.invalidateQueries({ queryKey: ["admin-profiles"] }),
        cache.invalidateQueries({ queryKey: ["admin-drivers-index"] }),
      ]);
    },
  });
}

function applyChange(input: InviteChange) {
  return input.email
    ? setAlphaInviteEmail(supabase, { email: input.email, role: input.role, active: input.active })
    : setAlphaInvite(supabase, {
        phone: input.phone ?? "",
        role: input.role,
        active: input.active,
      });
}

function useInviteUpdate(onDone: () => void) {
  const cache = useQueryClient();
  return useMutation({
    mutationFn: async (changes: InviteChange[]) => {
      for (const change of changes) await applyChange(change);
    },
    onSuccess: () => {
      onDone();
      return cache.invalidateQueries({ queryKey: ["alpha-invites"] });
    },
  });
}

function InvitationList() {
  const { session } = useSession();
  const [role, setRole] = useState<"client" | "driver">("client");
  const [credentials, setCredentials] = useState<TestInvitation | null>(null);
  const query = useQuery({
    queryKey: ["alpha-invites"],
    queryFn: () => listAlphaInvites(supabase),
  });
  const update = useInviteUpdate(() => setCredentials(null));
  const provision = useTestInvitation(session?.access_token, setCredentials);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setCredentials(null);
    provision.mutate({ role });
  };
  return (
    <section className="rounded-[14px] border border-neutral-200 bg-neutral-0 p-4">
      <h2 className="text-[13.5px] font-bold text-neutral-900">Invitations à l’alpha fermée</h2>
      <p className="mb-3 mt-1 text-[12.5px] text-neutral-500">{invitationIntro}</p>
      {!syntheticAccounts && <AlphaEmailInvite />}
      {syntheticAccounts && !fixedCampaign && (
        <form onSubmit={submit} className="flex flex-wrap gap-2">
          <label>
            Rôle
            <select
              value={role}
              onChange={(event) => setRole(event.target.value as typeof role)}
              className="ml-2 rounded border p-2"
            >
              <option value="client">Passager</option>
              <option value="driver">Chauffeur</option>
            </select>
          </label>
          <button
            type="submit"
            disabled={update.isPending || provision.isPending}
            className="rounded bg-brand-600 px-3 text-neutral-0"
          >
            Créer une invitation de test
          </button>
        </form>
      )}
      {query.error || update.error ? (
        <p role="alert">Invitation non confirmée. Vérifiez l’adresse et le réseau.</p>
      ) : null}
      {update.isSuccess ? <p role="status">Liste mise à jour par le serveur.</p> : null}
      {provision.error ? <p role="alert">{provision.error.message}</p> : null}
      {credentials && (
        <InvitationCredentials credentials={credentials} hide={() => setCredentials(null)} />
      )}
      <AlphaInviteList
        rows={query.data}
        updating={update.isPending}
        apply={update.mutate}
        extra={(row) =>
          syntheticAccounts && row.is_active && /^2410000091\d{2}$/.test(row.phone ?? "") ? (
            <button
              type="button"
              disabled={provision.isPending}
              className="underline"
              onClick={() => {
                setCredentials(null);
                provision.mutate({ phone: row.phone ?? "", role: row.role as "client" | "driver" });
              }}
            >
              Afficher le code
            </button>
          ) : null
        }
      />
    </section>
  );
}

export function AlphaInvitations() {
  const { session } = useSession();
  const { adminRole } = useAdminProfile(session?.user.id);
  return adminRole === "ops" || adminRole === "superadmin" ? <InvitationList /> : null;
}
