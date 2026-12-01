// Enregistrement d'un tracé GPS (route parcourue par un admin en voiture).
// Logique pure : filtre les relevés imprécis ou trop rapprochés, calcule la
// longueur et produit l'EWKT LineString attendu par `record_admin_road`.

import { distanceM, type LonLat } from "./geo";

export interface GpsFix extends LonLat {
  /** Précision horizontale annoncée par le téléphone, en mètres. */
  accuracyM: number;
  /** Horodatage du relevé (ms depuis l'époque). */
  at: number;
}

export interface TraceOptions {
  /** Relevé ignoré au-delà de cette précision (m). */
  maxAccuracyM: number;
  /** Écart minimal entre deux points gardés (m) : évite les grappes à l'arrêt. */
  minStepM: number;
  /** Saut maximal crédible entre deux points (m) : écarte un relevé aberrant. */
  maxJumpM: number;
}

export const DEFAULT_TRACE_OPTIONS: TraceOptions = {
  maxAccuracyM: 30,
  minStepM: 8,
  maxJumpM: 500,
};

/** Longueur minimale acceptée par le backend (m). */
export const MIN_TRACE_LENGTH_M = 20;

export interface Trace {
  points: GpsFix[];
  lengthM: number;
  /** Relevés écartés (imprécis ou aberrants), pour informer l'admin. */
  rejected: number;
}

export function emptyTrace(): Trace {
  return { points: [], lengthM: 0, rejected: 0 };
}

/** Ajoute un relevé au tracé s'il est exploitable. Ne modifie pas l'entrée. */
export function addFix(trace: Trace, fix: GpsFix, opts = DEFAULT_TRACE_OPTIONS): Trace {
  if (!Number.isFinite(fix.accuracyM) || fix.accuracyM > opts.maxAccuracyM) {
    return { ...trace, rejected: trace.rejected + 1 };
  }
  const last = trace.points.at(-1);
  if (!last) return { ...trace, points: [fix] };
  const step = distanceM(last, fix);
  if (step < opts.minStepM) return trace;
  if (step > opts.maxJumpM) return { ...trace, rejected: trace.rejected + 1 };
  return {
    points: [...trace.points, fix],
    lengthM: trace.lengthM + step,
    rejected: trace.rejected,
  };
}

/** Le tracé peut-il être envoyé ? */
export function isTraceSendable(trace: Trace): boolean {
  return trace.points.length >= 2 && trace.lengthM >= MIN_TRACE_LENGTH_M;
}

/** LineString EWKT (SRID 4326), coordonnées arrondies au mètre (5 décimales). */
export function traceToEwkt(trace: Trace): string {
  const coords = trace.points
    .map((p) => `${Math.round(p.lon * 1e5) / 1e5} ${Math.round(p.lat * 1e5) / 1e5}`)
    .join(",");
  return `SRID=4326;LINESTRING(${coords})`;
}

/** Précision médiane des points gardés (m), arrondie. */
export function medianAccuracyM(trace: Trace): number | null {
  if (trace.points.length === 0) return null;
  const sorted = trace.points.map((p) => p.accuracyM).sort((a, b) => a - b);
  return Math.round(sorted[Math.floor(sorted.length / 2)] ?? 0);
}

/** Longueur lisible : « 850 m », « 2,4 km ». */
export function formatLength(m: number): string {
  if (m < 1000) return `${Math.round(m)} m`;
  return `${(m / 1000).toFixed(1).replace(".", ",")} km`;
}
