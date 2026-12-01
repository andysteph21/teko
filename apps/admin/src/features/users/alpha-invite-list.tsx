"use client";
// Liste des invitations à l'alpha avec sélection : on coche des testeurs
// (ou tous ceux affichés après filtre) pour retirer ou réactiver leur
// invitation en une fois (1er décembre 2026).

import type { listAlphaInvites } from "@teko/api-client";
import { useState } from "react";

export type Invitation = Awaited<ReturnType<typeof listAlphaInvites>>[number];
export type Role = "client" | "driver";
/** Une invitation porte un numéro vérifié ou un e-mail vérifié. */
export type InviteChange = { phone?: string; email?: string; role: Role; active: boolean };

const ROLE_FILTERS = [
  { id: "all", label: "Tous" },
  { id: "client", label: "Passagers" },
  { id: "driver", label: "Chauffeurs" },
] as const;

export function changeFor(row: Invitation, active: boolean): InviteChange {
  const identity = row.email ? { email: row.email } : { phone: row.phone ?? "" };
  return { ...identity, role: row.role as Role, active };
}

function matches(row: Invitation, role: string, search: string): boolean {
  if (role !== "all" && row.role !== role) return false;
  const label = row.email ?? row.phone ?? "";
  return label.toLowerCase().includes(search.trim().toLowerCase());
}

interface ListProps {
  rows: Invitation[] | undefined;
  updating: boolean;
  apply: (changes: InviteChange[]) => void;
  extra?: (row: Invitation) => React.ReactNode;
}

export function AlphaInviteList({ rows, updating, apply, extra }: ListProps) {
  const [role, setRole] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const visible = (rows ?? []).filter((row) => matches(row, role, search));
  const chosen = visible.filter((row) => selected.has(row.id));
  const allChosen = visible.length > 0 && chosen.length === visible.length;
  const toggle = (id: string) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const bulk = (active: boolean) => {
    apply(chosen.filter((row) => row.is_active !== active).map((row) => changeFor(row, active)));
    setSelected(new Set());
  };
  return (
    <div className="mt-3">
      <ListToolbar
        role={role}
        setRole={setRole}
        search={search}
        setSearch={setSearch}
        count={visible.length}
      />
      <div className="flex flex-wrap items-center gap-3 border-b border-neutral-100 py-2 text-sm">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            data-testid="alpha-select-all"
            checked={allChosen}
            onChange={() => setSelected(allChosen ? new Set() : new Set(visible.map((r) => r.id)))}
          />
          {chosen.length > 0
            ? `${chosen.length} sélectionné${chosen.length > 1 ? "s" : ""}`
            : "Tout sélectionner"}
        </label>
        <button
          type="button"
          data-testid="alpha-bulk-revoke"
          disabled={updating || chosen.length === 0}
          className="underline disabled:opacity-40"
          onClick={() => bulk(false)}
        >
          Retirer les invitations
        </button>
        <button
          type="button"
          data-testid="alpha-bulk-activate"
          disabled={updating || chosen.length === 0}
          className="underline disabled:opacity-40"
          onClick={() => bulk(true)}
        >
          Réactiver
        </button>
      </div>
      <ul className="divide-y divide-neutral-100">
        {visible.map((row) => (
          <li key={row.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
            <input
              type="checkbox"
              aria-label={`Sélectionner ${row.email ?? row.phone}`}
              checked={selected.has(row.id)}
              onChange={() => toggle(row.id)}
            />
            <span>
              {row.email ?? `+${row.phone}`} · {row.role === "driver" ? "Chauffeur" : "Passager"} ·{" "}
              {row.is_active ? "Invité" : "Retiré"}
            </span>
            <button
              type="button"
              disabled={updating}
              className="underline"
              onClick={() => apply([changeFor(row, !row.is_active)])}
            >
              {row.is_active ? "Retirer l’invitation" : "Réactiver l’invitation"}
            </button>
            {extra?.(row)}
          </li>
        ))}
      </ul>
    </div>
  );
}

interface ToolbarProps {
  role: string;
  setRole: (role: string) => void;
  search: string;
  setSearch: (value: string) => void;
  count: number;
}

function ListToolbar({ role, setRole, search, setSearch, count }: ToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      {ROLE_FILTERS.map((filter) => (
        <button
          key={filter.id}
          type="button"
          aria-pressed={role === filter.id}
          onClick={() => setRole(filter.id)}
          className={`rounded-full px-3 py-1 ${
            role === filter.id ? "bg-brand-600 text-neutral-0" : "bg-neutral-100"
          }`}
        >
          {filter.label}
        </button>
      ))}
      <input
        type="search"
        data-testid="alpha-search"
        placeholder="Chercher une adresse"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        className="rounded border p-1.5"
      />
      <span className="text-xs text-neutral-500">
        {count} invitation{count > 1 ? "s" : ""}
      </span>
    </div>
  );
}
