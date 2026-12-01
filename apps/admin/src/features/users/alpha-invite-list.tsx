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
    <div className="mt-4 overflow-hidden rounded-[14px] border border-neutral-200">
      <ListToolbar
        role={role}
        setRole={setRole}
        search={search}
        setSearch={setSearch}
        count={visible.length}
      />
      <BulkBar
        allChosen={allChosen}
        count={chosen.length}
        updating={updating}
        toggleAll={() => setSelected(allChosen ? new Set() : new Set(visible.map((r) => r.id)))}
        bulk={bulk}
      />
      <ul className="divide-y divide-neutral-100">
        {visible.map((row) => (
          <InviteRow
            key={row.id}
            row={row}
            checked={selected.has(row.id)}
            toggle={() => toggle(row.id)}
            updating={updating}
            apply={apply}
            extra={extra}
          />
        ))}
      </ul>
    </div>
  );
}

const ACTION =
  "rounded-lg px-2 py-1 text-[11.5px] font-bold text-brand-700 hover:bg-brand-50 disabled:opacity-40";

function InviteRow({
  row,
  checked,
  toggle,
  updating,
  apply,
  extra,
}: Omit<ListProps, "rows"> & { row: Invitation; checked: boolean; toggle: () => void }) {
  const driver = row.role === "driver";
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-[12.5px]">
      <input
        type="checkbox"
        className="accent-client-accent"
        aria-label={`Sélectionner ${row.email ?? row.phone}`}
        checked={checked}
        onChange={toggle}
      />
      <span className="min-w-0 flex-1 truncate font-mono text-[12px] text-neutral-900">
        {row.email ?? `+${row.phone}`}
      </span>
      <span
        className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-extrabold uppercase tracking-wide ${
          driver
            ? "bg-driver-accent-light text-driver-accent-dark"
            : "bg-client-accent/10 text-client-accent"
        }`}
      >
        {driver ? "Chauffeur" : "Passager"}
      </span>
      <span
        className={`w-14 text-[10.5px] font-bold ${row.is_active ? "text-success-dark" : "text-neutral-400"}`}
      >
        {row.is_active ? "Invité" : "Retiré"}
      </span>
      <button
        type="button"
        disabled={updating}
        className={ACTION}
        onClick={() => apply([changeFor(row, !row.is_active)])}
      >
        {row.is_active ? "Retirer l’invitation" : "Réactiver l’invitation"}
      </button>
      {extra?.(row)}
    </li>
  );
}

interface BulkBarProps {
  allChosen: boolean;
  count: number;
  updating: boolean;
  toggleAll: () => void;
  bulk: (active: boolean) => void;
}

function BulkBar({ allChosen, count, updating, toggleAll, bulk }: BulkBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2 border-b border-neutral-100 bg-neutral-50 px-4 py-2 text-[12px]">
      <label className="flex items-center gap-2 font-semibold text-neutral-700">
        <input
          type="checkbox"
          className="accent-client-accent"
          data-testid="alpha-select-all"
          checked={allChosen}
          onChange={toggleAll}
        />
        {count > 0 ? `${count} sélectionné${count > 1 ? "s" : ""}` : "Tout sélectionner"}
      </label>
      <button
        type="button"
        data-testid="alpha-bulk-revoke"
        disabled={updating || count === 0}
        className="ml-auto rounded-lg px-2 py-1 text-[11.5px] font-bold text-error hover:bg-error-light disabled:opacity-40"
        onClick={() => bulk(false)}
      >
        Retirer les invitations
      </button>
      <button
        type="button"
        data-testid="alpha-bulk-activate"
        disabled={updating || count === 0}
        className={ACTION}
        onClick={() => bulk(true)}
      >
        Réactiver
      </button>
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
    <div className="flex flex-wrap items-center gap-2 border-b border-neutral-100 px-4 py-2.5">
      {ROLE_FILTERS.map((filter) => (
        <button
          key={filter.id}
          type="button"
          aria-pressed={role === filter.id}
          onClick={() => setRole(filter.id)}
          className={`rounded-full border px-3.5 py-1.5 text-[11.5px] font-semibold ${
            role === filter.id
              ? "border-brand-600 bg-brand-50 text-brand-800"
              : "border-neutral-200 bg-neutral-0 text-neutral-500"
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
        className="h-[32px] w-full max-w-[260px] rounded-[10px] bg-neutral-100 px-3 text-[12.5px] outline-none placeholder:text-neutral-400"
      />
      <span className="ml-auto text-[11.5px] text-neutral-500">
        {count} invitation{count > 1 ? "s" : ""}
      </span>
    </div>
  );
}
