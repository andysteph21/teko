"use client";

// « Tracer une route » (1er décembre 2026) : un admin roule sur une route
// absente de la carte, la console ouverte sur son téléphone ; le tracé
// envoyé est validé d'office (record_admin_road).

import dynamic from "next/dynamic";
import Link from "next/link";
import { PageHeader } from "../../shell/page-header";
import { problemMessage } from "./trace-messages";
import { TracePanel } from "./trace-panel";
import { TraceReview } from "./trace-review";
import { useRoadRecorder } from "./use-road-recorder";

const TraceMap = dynamic(() => import("./trace-map"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center text-neutral-400 text-sm">
      Chargement de la carte…
    </div>
  ),
});

export function TracePage() {
  const recorder = useRoadRecorder();
  const { phase, trace } = recorder;

  return (
    <div className="flex h-[calc(100dvh-4rem)] flex-col lg:h-dvh">
      <PageHeader title="Tracer une route">
        <Link href="/map" className="ml-auto text-[12.5px] font-semibold text-brand-700">
          Retour
        </Link>
      </PageHeader>
      <div className="relative min-h-0 flex-1">
        <TraceMap points={trace.points} review={phase === "review"} />
        {phase === "recording" ? (
          <span className="absolute top-3 left-3 rounded-full bg-error px-3 py-1 font-bold text-[12px] text-neutral-0">
            ● Enregistrement
          </span>
        ) : null}
      </div>
      <TracePanel
        phase={phase}
        trace={trace}
        notice={problemMessage(recorder.problem)}
        onStart={() => void recorder.start()}
        onStop={recorder.stop}
        review={
          <TraceReview trace={trace} startedAt={recorder.startedAt} onRestart={recorder.reset} />
        }
      />
    </div>
  );
}
