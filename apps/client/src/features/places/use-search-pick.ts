// Choix d'un lieu dans la recherche C-08 : départ ou destination. Un repère
// trouvé par la recherche devient repère de référence et ouvre l'affinage
// (point exact à côté, décision du 1er décembre 2026).

import { distanceM, type LonLat } from "@teko/maps";
import { type Href, useRouter } from "expo-router";
import { Alert } from "react-native";
import { type PlacePick, useBookingStore } from "../booking/store";
import type { PickPlace } from "./search-sections";

function rejectSamePoint(origin: LonLat, destination: LonLat): boolean {
  if (distanceM(origin, destination) >= 1) return false;
  Alert.alert("Départ et arrivée trop proches", "Choisis une autre destination.");
  return true;
}

export function useSearchPick(choosingOrigin: boolean, onOriginChosen: () => void): PickPlace {
  const router = useRouter();
  return (position, label, landmarkId, fromSearch) => {
    const store = useBookingStore.getState();
    const place: PlacePick = {
      position,
      label,
      landmarkId,
      ...(fromSearch ? { reference: { name: label, position } } : {}),
    };
    if (choosingOrigin) {
      store.setOrigin(place);
      onOriginChosen();
      if (fromSearch) {
        router.push({ pathname: "/(main)/refine", params: { target: "origin" } } as Href);
      }
      return;
    }
    if (store.origin && rejectSamePoint(store.origin.position, position)) return;
    store.setDestination(place);
    router.push("/(main)/refine" as Href);
  };
}
