"use client";

// Revue du tracé terminé : nom facultatif, puis enregistrement (validé
// d'office) ou nouveau départ.

import { isTraceSendable, medianAccuracyM, type Trace, traceToEwkt } from "@teko/maps";
import { useState } from "react";
import { saveErrorMessage } from "./trace-messages";
import { PRIMARY_BUTTON, SECONDARY_BUTTON } from "./trace-panel";
import { useRecordRoad } from "./use-record-road";

export interface TraceReviewProps {
  trace: Trace;
  startedAt: string | null;
  onRestart: () => void;
}

export function TraceReview({ trace, startedAt, onRestart }: TraceReviewProps) {
  const [name, setName] = useState("");
  const mutation = useRecordRoad();
  const sendable = isTraceSendable(trace);

  if (mutation.isSuccess) {
    return (
      <>
        <p className="text-[13px] font-semibold text-success-dark" data-testid="trace-saved">
          Route enregistrée et validée.
        </p>
        <button type="button" className={PRIMARY_BUTTON} onClick={onRestart}>
          Tracer une autre route
        </button>
      </>
    );
  }

  const save = () =>
    mutation.mutate({
      ewkt: traceToEwkt(trace),
      name: name.trim() || undefined,
      meta: {
        accuracy_m: medianAccuracyM(trace),
        started_at: startedAt ?? undefined,
        ended_at: new Date().toISOString(),
      },
    });

  return (
    <>
      {sendable ? (
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={120}
          placeholder="Nom de la route (facultatif)"
          aria-label="Nom de la route"
          className="h-[44px] rounded-[12px] border border-neutral-200 px-3 text-[14px]"
        />
      ) : (
        <p className="text-xs font-semibold text-warning-dark">
          Tracé trop court pour être enregistré (au moins 20 m).
        </p>
      )}
      {mutation.isError ? (
        <p className="text-xs font-semibold text-error">{saveErrorMessage(mutation.error)}</p>
      ) : null}
      <button
        type="button"
        className={PRIMARY_BUTTON}
        disabled={!sendable || mutation.isPending}
        onClick={save}
        data-testid="trace-save"
      >
        {mutation.isPending ? "Enregistrement…" : "Enregistrer la route"}
      </button>
      <button type="button" className={SECONDARY_BUTTON} onClick={onRestart}>
        Recommencer
      </button>
    </>
  );
}
