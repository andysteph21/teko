// Repère de référence côté chauffeur (décision du 1er décembre 2026) : le
// client peut placer son point exact à côté du repère choisi. Le chauffeur
// voit alors le repère et un pointillé jusqu'au point exact — en approche
// pour le départ, en course pour la destination (jamais avant le démarrage).

import { landmarkPositions } from "@teko/api-client";
import { AT_LANDMARK_M, distanceM, type LonLat } from "@teko/maps";
import type { RideRow, RideStatus } from "@teko/types";
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

export interface ReferenceLandmark {
  landmark: LonLat;
  target: LonLat;
}

function phaseLandmarkId(ride: RideRow | null, status: RideStatus | null): string | null {
  if (!ride || !status) return null;
  if (status === "started") return ride.dest_landmark_id ?? null;
  // Point de rencontre : le client va au repère même, rien à montrer.
  if (ride.meeting_landmark_id) return null;
  return ["accepted", "enroute", "arrived"].includes(status)
    ? (ride.origin_landmark_id ?? null)
    : null;
}

export function useReferenceLandmark(
  ride: RideRow | null,
  status: RideStatus | null,
  target: LonLat | null,
): ReferenceLandmark | null {
  const id = phaseLandmarkId(ride, status);
  const [found, setFound] = useState<{ id: string; position: LonLat } | null>(null);
  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    void landmarkPositions(supabase, [id])
      .then((map) => {
        const hit = map[id];
        if (!cancelled && hit) setFound({ id, position: hit.position });
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [id]);
  if (!id || !target || found?.id !== id) return null;
  if (distanceM(found.position, target) < AT_LANDMARK_M) return null;
  return { landmark: found.position, target };
}
