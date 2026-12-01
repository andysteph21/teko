// Bandeau carte de la recherche C-08 (retour du 1er décembre 2026) : la
// carte reste visible au-dessus de la liste, résultats numérotés comme les
// lignes ; toucher une pastille choisit ce repère.

import { type GeomInput, type LonLat, toLonLat } from "@teko/maps";
import type { TableRow } from "@teko/types";
import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { DEFAULT_CENTER, TILES_URL } from "../../config";
import { useResolvedMapMode } from "../data/data-state";
import { ClientDot } from "../map/client-dot";
import { TekoMapView } from "../map/native-map";
import { ResultPins } from "./reference-layers";
import type { PickPlace } from "./search-sections";

export interface SearchMapProps {
  origin: LonLat | null;
  results: TableRow<"teko_landmarks">[];
  active: boolean;
  onPick: PickPlace;
}

export function SearchMap({ origin, results, active, onPick }: SearchMapProps) {
  const mode = useResolvedMapMode();
  const pins = useMemo(
    () =>
      active
        ? results.map((row) => ({ id: row.id, position: toLonLat(row.geom as GeomInput) }))
        : [],
    [active, results],
  );
  const fitPoints = useMemo(() => (pins.length > 0 ? pins.map((p) => p.position) : null), [pins]);
  const pickPin = (id: string) => {
    const row = results.find((r) => r.id === id);
    if (row) onPick(toLonLat(row.geom as GeomInput), row.name, row.id, true);
  };
  return (
    <View style={styles.map} testID="search-map">
      <TekoMapView
        options={{ tilesUrl: TILES_URL, eco: mode.mode === "eco" }}
        center={origin ?? DEFAULT_CENTER}
        zoom={13.5}
        fitPoints={fitPoints}
      >
        <ClientDot position={origin} />
        <ResultPins places={pins} onPress={pickPin} />
      </TekoMapView>
    </View>
  );
}

const styles = StyleSheet.create({ map: { height: 190, overflow: "hidden" } });
