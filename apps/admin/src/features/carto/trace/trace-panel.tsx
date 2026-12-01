"use client";

// Panneau bas de l'écran « Tracer une route » : chiffres du tracé et action
// de la phase en cours (démarrer, terminer, enregistrer). Gros boutons :
// l'écran sert en voiture, téléphone sur support.

import { formatLength, medianAccuracyM, type Trace } from "@teko/maps";
import type { ReactNode } from "react";
import type { RecorderPhase } from "./use-road-recorder";

const PRIMARY =
  "h-[52px] w-full rounded-[16px] bg-gradient-to-br from-brand-700 to-client-accent text-[15px] font-bold text-neutral-0 shadow-lg shadow-brand-700/35 disabled:opacity-50";
const SECONDARY =
  "h-[44px] w-full rounded-[14px] border border-neutral-200 bg-neutral-0 text-[13px] font-semibold text-neutral-700";

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-1 flex-col items-center rounded-[12px] bg-neutral-100 py-2">
      <span className="font-bold text-[17px] text-neutral-900">{value}</span>
      <span className="text-[11px] text-neutral-500">{label}</span>
    </div>
  );
}

export function TraceStats({ trace }: { trace: Trace }) {
  const accuracy = medianAccuracyM(trace);
  return (
    <div className="flex gap-2" data-testid="trace-stats">
      <Stat label="Distance" value={formatLength(trace.lengthM)} />
      <Stat label="Points" value={String(trace.points.length)} />
      <Stat label="Précision" value={accuracy === null ? "—" : `${accuracy} m`} />
    </div>
  );
}

export interface TracePanelProps {
  phase: RecorderPhase;
  trace: Trace;
  notice: string | null;
  onStart: () => void;
  onStop: () => void;
  review: ReactNode;
}

export function TracePanel({ phase, trace, notice, onStart, onStop, review }: TracePanelProps) {
  return (
    <div className="flex flex-col gap-3 border-neutral-200 border-t bg-neutral-0 px-5 pt-4 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
      {phase === "idle" ? (
        <p className="text-[12.5px] leading-relaxed text-neutral-600">
          Placez le téléphone sur son support, puis démarrez au début de la route. La route
          enregistrée est validée tout de suite et apparaît sur la carte de tous.
        </p>
      ) : (
        <TraceStats trace={trace} />
      )}
      {notice ? <p className="text-xs font-semibold text-warning-dark">{notice}</p> : null}
      {phase === "idle" ? (
        <button type="button" className={PRIMARY} onClick={onStart} data-testid="trace-start">
          Démarrer le tracé
        </button>
      ) : null}
      {phase === "recording" ? (
        <button type="button" className={SECONDARY} onClick={onStop} data-testid="trace-stop">
          Terminer le tracé
        </button>
      ) : null}
      {phase === "review" ? review : null}
    </div>
  );
}

export { PRIMARY as PRIMARY_BUTTON, SECONDARY as SECONDARY_BUTTON };
