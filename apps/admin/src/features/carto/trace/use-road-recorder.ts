"use client";

// Enregistreur de tracé (console sur téléphone) : suit la position du
// navigateur pendant le trajet et garde l'écran allumé. La logique de tri
// des relevés est pure, dans @teko/maps (trace.ts) ; ici, seulement les API
// du navigateur.

import { addFix, emptyTrace, type Trace } from "@teko/maps";
import { useCallback, useEffect, useRef, useState } from "react";

export type RecorderPhase = "idle" | "recording" | "review";
export type RecorderProblem = "unsupported" | "denied" | "unavailable" | null;

interface WakeLockLike {
  release(): Promise<void>;
}

async function keepScreenOn(): Promise<WakeLockLike | null> {
  const nav = navigator as Navigator & {
    wakeLock?: { request(kind: "screen"): Promise<WakeLockLike> };
  };
  try {
    return (await nav.wakeLock?.request("screen")) ?? null;
  } catch {
    return null; // Non bloquant : l'admin garde l'écran allumé lui-même.
  }
}

export function useRoadRecorder() {
  const [phase, setPhase] = useState<RecorderPhase>("idle");
  const [trace, setTrace] = useState<Trace>(emptyTrace);
  const [problem, setProblem] = useState<RecorderProblem>(null);
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const watchId = useRef<number | null>(null);
  const wakeLock = useRef<WakeLockLike | null>(null);

  const stopWatching = useCallback(() => {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    watchId.current = null;
    void wakeLock.current?.release();
    wakeLock.current = null;
  }, []);

  useEffect(() => stopWatching, [stopWatching]);

  const start = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setProblem("unsupported");
      return;
    }
    setProblem(null);
    setTrace(emptyTrace());
    setStartedAt(new Date().toISOString());
    setPhase("recording");
    wakeLock.current = await keepScreenOn();
    watchId.current = navigator.geolocation.watchPosition(
      (pos) => {
        // Un relevé reçu efface un « position introuvable » passager.
        setProblem((current) => (current === "unavailable" ? null : current));
        setTrace((current) =>
          addFix(current, {
            lon: pos.coords.longitude,
            lat: pos.coords.latitude,
            accuracyM: pos.coords.accuracy,
            at: pos.timestamp,
          }),
        );
      },
      (err) => setProblem(err.code === err.PERMISSION_DENIED ? "denied" : "unavailable"),
      { enableHighAccuracy: true, maximumAge: 0, timeout: 20_000 },
    );
  }, []);

  const stop = useCallback(() => {
    stopWatching();
    setProblem(null);
    setPhase("review");
  }, [stopWatching]);

  const reset = useCallback(() => {
    stopWatching();
    setTrace(emptyTrace());
    setStartedAt(null);
    setProblem(null);
    setPhase("idle");
  }, [stopWatching]);

  return { phase, trace, problem, startedAt, start, stop, reset };
}
