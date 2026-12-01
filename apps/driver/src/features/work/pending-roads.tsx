// Routes détectées « en attente de validation » (1er décembre 2026) : tracé
// en pointillé violet-gris, même langage que la console (08-carte-langage,
// couche teko-proposed-roads). Seul le tracé arrive (list_pending_roads),
// jamais les compteurs. Non chargé en mode éco (sobriété data).

import { GeoJSONSource, Layer } from "@maplibre/maplibre-react-native";
import { useQuery } from "@tanstack/react-query";
import { listPendingRoads } from "@teko/api-client";
import { type LonLat, proposedRoadsToGeoJson, toLonLatLine } from "@teko/maps";
import { supabase } from "../../lib/supabase";

export const PENDING_ROAD_COLOR = "#8B7FB0";

export interface PendingRoadLine {
  id: string;
  coordinates: LonLat[];
}

export function usePendingRoads(enabled: boolean) {
  return useQuery({
    queryKey: ["map", "pending-roads"],
    enabled,
    staleTime: 15 * 60_000,
    queryFn: async (): Promise<PendingRoadLine[]> =>
      (await listPendingRoads(supabase))
        .map((road) => ({ id: road.id, coordinates: toLonLatLine(road.geom) }))
        .filter((road) => road.coordinates.length >= 2),
  });
}

export function PendingRoads({ roads }: { roads: PendingRoadLine[] }) {
  if (roads.length === 0) return null;
  return (
    <GeoJSONSource id="drv-pending-roads" data={proposedRoadsToGeoJson(roads) as never}>
      <Layer
        type="line"
        layout={{ "line-cap": "round" }}
        paint={{
          "line-color": PENDING_ROAD_COLOR,
          "line-width": ["interpolate", ["exponential", 1.6], ["zoom"], 12, 1.8, 16, 4.5, 18, 9],
          "line-dasharray": [0.2, 2],
        }}
      />
    </GeoJSONSource>
  );
}
