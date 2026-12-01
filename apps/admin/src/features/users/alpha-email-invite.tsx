"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { setAlphaInviteEmail } from "@teko/api-client";
import { type FormEvent, useState } from "react";
import { supabase } from "../../lib/supabase";
import { parseAddresses } from "./invite-addresses";

type Role = "client" | "driver";

/** « 1 adresse invitée » / « 2 adresses invitées ». */
const plural = (count: number, word: string) => `${word}${count > 1 ? "s" : ""}`;

function ParseSummary({ ready, ignored }: { ready: number; ignored: string[] }) {
  const skipped =
    ignored.length > 0 ? ` · ${plural(ignored.length, "ignorée")} : ${ignored.join(", ")}` : "";
  return (
    <p className="text-xs text-neutral-500">
      Une adresse par ligne, ou séparées par des virgules. {ready} {plural(ready, "adresse")}{" "}
      {plural(ready, "prête")}
      {skipped}
    </p>
  );
}

function Outcome({ sent, failed }: { sent: number; failed: string[] }) {
  return (
    <>
      {sent > 0 ? (
        <p role="status" className="text-xs font-semibold text-success-dark">
          {sent} {plural(sent, "adresse")} {plural(sent, "invitée")}.
        </p>
      ) : null}
      {failed.length > 0 ? (
        <p role="alert" className="text-xs font-semibold text-error">
          {plural(failed.length, "Non confirmée")} : {failed.join(", ")}. Elles restent dans le
          champ ; vérifiez le réseau puis réessayez.
        </p>
      ) : null}
    </>
  );
}

/** Invitation par e-mail vérifié (décision A4 du 23 novembre 2026), en lot
 *  depuis le 1er décembre : on colle plusieurs adresses d'un coup. Chaque
 *  personne se connecte ensuite avec un code reçu à son adresse. */
export function AlphaEmailInvite() {
  const cache = useQueryClient();
  const [raw, setRaw] = useState("");
  const [role, setRole] = useState<Role>("client");
  const parsed = parseAddresses(raw);
  const invite = useMutation({
    mutationFn: async (addresses: string[]) => {
      const results = await Promise.allSettled(
        addresses.map((email) => setAlphaInviteEmail(supabase, { email, role, active: true })),
      );
      return addresses.filter((_, index) => results[index]?.status === "rejected");
    },
    onSuccess: (failed) => {
      setRaw(failed.join("\n"));
      return cache.invalidateQueries({ queryKey: ["alpha-invites"] });
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (parsed.valid.length > 0) invite.mutate(parsed.valid);
  };
  const failed = invite.data ?? [];
  const sent = (invite.variables?.length ?? 0) - failed.length;
  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <label className="flex flex-col gap-1.5 text-xs font-semibold">
        Adresses e-mail des testeurs
        <textarea
          data-testid="alpha-emails"
          rows={4}
          placeholder={"awa@exemple.com\nmoussa@exemple.com"}
          value={raw}
          onChange={(event) => setRaw(event.target.value)}
          className="rounded-[10px] bg-neutral-100 p-3 font-mono text-[12.5px] font-normal outline-none placeholder:text-neutral-400"
        />
      </label>
      <ParseSummary ready={parsed.valid.length} ignored={parsed.invalid} />
      <div className="flex flex-wrap items-center gap-2">
        <label className="text-xs font-semibold">
          Rôle
          <select
            data-testid="alpha-emails-role"
            value={role}
            onChange={(event) => setRole(event.target.value as Role)}
            className="ml-2 h-[38px] rounded-[10px] bg-neutral-100 px-3 text-[13px] outline-none"
          >
            <option value="client">Passager</option>
            <option value="driver">Chauffeur</option>
          </select>
        </label>
        <button
          type="submit"
          data-testid="alpha-emails-submit"
          disabled={invite.isPending || parsed.valid.length === 0}
          className="h-[38px] rounded-[16px] bg-gradient-to-br from-brand-700 to-client-accent px-4 text-[13px] font-bold text-neutral-0 shadow-lg shadow-brand-700/35 disabled:opacity-50"
        >
          {parsed.valid.length > 1
            ? `Inviter ces ${parsed.valid.length} adresses`
            : "Inviter cette adresse"}
        </button>
      </div>
      {invite.isSuccess ? <Outcome sent={sent} failed={failed} /> : null}
    </form>
  );
}
