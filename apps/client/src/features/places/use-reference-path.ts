// Chemin à pied du repère au point exact (Valhalla « pedestrian »), calculé
// une fois la carte au repos. Sans route connue ou hors ligne : ligne droite
// pointillée, la direction et la distance restent justes.

import { useQuery } from "@tanstack/react-query";
import { AT_LANDMARK_M, distanceM, fetchRoute, type LonLat, MAX_REFERENCE_M } from "@teko/maps";
import { VALHALLA_URL } from "../../config";

export interface ReferencePath {
  coordinates: LonLat[];
  /** Longueur du chemin réel, absente en repli ligne droite. */
  pathM?: number;
}

/** Arrondi ~1 m : la clé de cache ne change pas à chaque micro-geste. */
function key(p: LonLat): string {
  return `${p.lon.toFixed(5)},${p.lat.toFixed(5)}`;
}

export function useReferencePath(landmark: LonLat | null, point: LonLat | null): ReferencePath {
  const straight = landmark && point ? distanceM(landmark, point) : 0;
  const wanted =
    Boolean(landmark && point) && straight >= AT_LANDMARK_M && straight <= MAX_REFERENCE_M;
  const query = useQuery({
    queryKey: ["reference-path", landmark ? key(landmark) : "", point ? key(point) : ""],
    queryFn: () => fetchRoute(VALHALLA_URL, landmark as LonLat, point as LonLat, "pedestrian"),
    enabled: wanted,
    staleTime: 5 * 60_000,
    retry: false,
  });
  if (!wanted || !landmark || !point) return { coordinates: [] };
  const route = query.data;
  // Un chemin plus de 3× plus long que le vol d'oiseau trahit un réseau
  // incomplet (ruelles absentes d'OSM) : la ligne droite informe mieux.
  if (route && route.coordinates.length >= 2 && route.distanceM <= straight * 3) {
    return { coordinates: [landmark, ...route.coordinates, point], pathM: route.distanceM };
  }
  return { coordinates: [landmark, point] };
}
