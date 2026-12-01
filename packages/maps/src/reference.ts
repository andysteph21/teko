// Repère de référence (décision du 1er décembre 2026) — le repère sert à
// indiquer un point exact voisin : « à 250 m au nord-est du repère, 3 min à
// pied ». Fonctions pures partagées par l'app client (affinage) et l'app
// chauffeur (lecture de l'indication).

import { bearingBetween, distanceM, type LonLat } from "./geo";

/** Au-delà, le repère n'aide plus : le serveur refuse (migration du 1er déc.). */
export const MAX_REFERENCE_M = 1000;
/** En deçà, le point est « au repère » (précision GPS d'un téléphone d'entrée de gamme). */
export const AT_LANDMARK_M = 30;
/** Marche urbaine prudente : 4,5 km/h. */
const WALK_M_PER_MIN = 75;

const DIRECTIONS = [
  "au nord",
  "au nord-est",
  "à l'est",
  "au sud-est",
  "au sud",
  "au sud-ouest",
  "à l'ouest",
  "au nord-ouest",
] as const;

export type CompassDirection = (typeof DIRECTIONS)[number];

/** Huit secteurs de 45° centrés sur les points cardinaux. */
export function compassDirection(bearing: number): CompassDirection {
  const normalized = ((bearing % 360) + 360) % 360;
  return DIRECTIONS[Math.round(normalized / 45) % 8] as CompassDirection;
}

export interface ReferenceOffset {
  /** Distance du trajet si connue, sinon à vol d'oiseau (mètres). */
  distanceM: number;
  direction: CompassDirection;
  walkMin: number;
  atLandmark: boolean;
  tooFar: boolean;
}

/** Position du point exact par rapport au repère. `pathM` : longueur du
 *  chemin réel quand le routage l'a donnée (sinon vol d'oiseau). */
export function referenceOffset(landmark: LonLat, point: LonLat, pathM?: number): ReferenceOffset {
  const straight = distanceM(landmark, point);
  const distance = pathM && pathM >= straight ? pathM : straight;
  return {
    distanceM: distance,
    direction: compassDirection(bearingBetween(landmark, point)),
    walkMin: Math.max(1, Math.round(distance / WALK_M_PER_MIN)),
    atLandmark: straight < AT_LANDMARK_M,
    tooFar: straight > MAX_REFERENCE_M,
  };
}

/** « 40 m », « 250 m », « 1,2 km » — arrondi lisible pour une indication. */
export function roundedDistanceText(meters: number): string {
  if (meters >= 1000) return `${(meters / 1000).toFixed(1).replace(".", ",")} km`;
  const step = meters < 100 ? 10 : 50;
  return `${Math.max(step, Math.round(meters / step) * step)} m`;
}

/** Indication lisible : « À 250 m au nord-est de Marché Mont-Bouët · 3 min à pied ».
 *  Au repère même : « Au repère Marché Mont-Bouët ». */
export function referenceText(name: string, offset: ReferenceOffset): string {
  if (offset.atLandmark) return `Au repère ${name}`;
  const minutes = `${offset.walkMin} min à pied`;
  return `À ${roundedDistanceText(offset.distanceM)} ${offset.direction} de ${name} · ${minutes}`;
}

/** Indication transmise au chauffeur (≤ 200 caractères, contrainte serveur) :
 *  repère de référence puis précision libre du client. */
export function composeHint(reference: string | undefined, free: string | undefined): string {
  const parts = [reference?.trim(), free?.trim()].filter((p): p is string => Boolean(p));
  const text = parts.join(" — ");
  return text.length <= 200 ? text : `${text.slice(0, 199)}…`;
}
