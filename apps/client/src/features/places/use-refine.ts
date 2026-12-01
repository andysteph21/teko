// État de l'affinage C-09 (décision du 1er décembre 2026) : le repère choisi
// sert de référence, le client place le point exact en déplaçant la carte
// sous l'épingle centrale. Position en direct pendant le geste, chemin à pied
// recalculé une fois la carte au repos.

import { type LonLat, referenceOffset, referenceText } from "@teko/maps";
import { useState } from "react";
import type { PlacePick } from "../booking/store";
import { useReferencePath } from "./use-reference-path";

export interface RefineState {
  /** Point exact retenu (centre de la carte au repos). */
  point: LonLat;
  onCenterChange: (center: LonLat) => void;
  onCenterMoving: (center: LonLat) => void;
  /** Repère de référence affiché, chemin et texte calculés. */
  landmark: LonLat | null;
  path: LonLat[];
  text: string | null;
  tooFar: boolean;
  /** Demande de recentrage sur le repère (« Au repère même »). */
  recenter: LonLat | null;
  backToLandmark: () => void;
  /** Lieu final : point exact + indication de référence. */
  refined: (hint: string) => PlacePick;
}

export function useRefine(place: PlacePick): RefineState {
  const [point, setPoint] = useState<LonLat>(place.position);
  const [live, setLive] = useState<LonLat | null>(null);
  const [recenter, setRecenter] = useState<LonLat | null>(null);
  const reference = place.reference ?? null;
  const landmark = reference?.position ?? null;
  const path = useReferencePath(landmark, point);

  const shown = live ?? point;
  const offset = landmark ? referenceOffset(landmark, shown, live ? undefined : path.pathM) : null;
  // Le nom du repère est déjà le titre du panneau : « de ce repère » suffit.
  const text =
    reference && offset && !offset.atLandmark ? referenceText("ce repère", offset) : null;

  return {
    point,
    onCenterChange: (center) => {
      setLive(null);
      setPoint(center);
    },
    onCenterMoving: setLive,
    landmark,
    path: live ? [] : path.coordinates,
    text,
    tooFar: offset?.tooFar ?? false,
    recenter,
    backToLandmark: () => {
      if (!landmark) return;
      setRecenter({ ...landmark });
      setLive(null);
      setPoint(landmark);
    },
    refined: (hint) => {
      const finalOffset = landmark ? referenceOffset(landmark, point, path.pathM) : null;
      const finalText =
        reference && finalOffset ? referenceText(reference.name, finalOffset) : undefined;
      return {
        ...place,
        position: point,
        hint: hint.trim() || undefined,
        referenceText: finalText,
      };
    },
  };
}
