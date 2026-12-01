// Surcouches carte du repère de référence (décision du 1er décembre 2026) :
// résultats de recherche numérotés, repère ambre (langage carte figé) et
// tracé pointillé du repère au point exact. L'épingle du point exact est une
// vue RN fixe au centre (CenterPin) : c'est la carte qui bouge dessous.

import { GeoJSONSource, Layer } from "@maplibre/maplibre-react-native";
import {
  clientPositionToGeoJson,
  type FeatureCollection,
  type LonLat,
  MAP_COLORS,
  routeToGeoJson,
} from "@teko/maps";
import { StyleSheet, View } from "react-native";

export interface NumberedPlace {
  id: string;
  position: LonLat;
}

export function numberedPlacesToGeoJson(places: NumberedPlace[]): FeatureCollection {
  return {
    type: "FeatureCollection",
    features: places.map((place, index) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [place.position.lon, place.position.lat] },
      properties: { id: place.id, n: String(index + 1) },
    })),
  } as FeatureCollection;
}

/** Résultats de recherche (C-08) : pastilles ambre numérotées comme la liste. */
export function ResultPins(props: { places: NumberedPlace[]; onPress: (id: string) => void }) {
  const { places, onPress } = props;
  if (places.length === 0) return null;
  return (
    <GeoJSONSource
      id="rn-search-results"
      data={numberedPlacesToGeoJson(places) as never}
      onPress={(event) => {
        const id = event.nativeEvent.features?.[0]?.properties?.id;
        if (typeof id === "string") onPress(id);
      }}
    >
      <Layer
        type="circle"
        paint={{
          "circle-color": MAP_COLORS.markerLandmark,
          "circle-radius": 11,
          "circle-stroke-color": MAP_COLORS.halo,
          "circle-stroke-width": 2,
        }}
      />
      <Layer
        type="symbol"
        layout={{
          "text-field": ["get", "n"],
          // Police servie par Martin (style @teko/maps) : sans elle, MapLibre
          // demande « Open Sans » (404) et n'affiche pas les numéros.
          "text-font": ["DejaVu Sans Bold"],
          "text-size": 12,
          "text-allow-overlap": true,
          "text-ignore-placement": true,
        }}
        paint={{ "text-color": "#3D0F5C" }}
      />
    </GeoJSONSource>
  );
}

/** Repère de référence : carré arrondi ambre cerclé de blanc (08-carte-langage). */
export function ReferenceLandmark({ position }: { position: LonLat | null }) {
  if (!position) return null;
  return (
    <GeoJSONSource id="rn-reference-landmark" data={clientPositionToGeoJson(position) as never}>
      <Layer
        type="circle"
        paint={{
          "circle-color": MAP_COLORS.markerLandmark,
          "circle-opacity": 0.16,
          "circle-radius": 24,
        }}
      />
      <Layer
        type="circle"
        paint={{
          "circle-color": MAP_COLORS.markerLandmark,
          "circle-radius": 9,
          "circle-stroke-color": MAP_COLORS.halo,
          "circle-stroke-width": 3,
        }}
      />
    </GeoJSONSource>
  );
}

/** Chemin du repère au point exact : pointillé violet (itinéraire secondaire). */
export function ReferencePath({ coordinates }: { coordinates: LonLat[] }) {
  if (coordinates.length < 2) return null;
  return (
    <GeoJSONSource id="rn-reference-path" data={routeToGeoJson(coordinates) as never}>
      <Layer
        type="line"
        layout={{ "line-cap": "round", "line-join": "round" }}
        paint={{
          "line-color": MAP_COLORS.routeLine,
          "line-width": 4,
          "line-dasharray": [1.2, 1.6],
        }}
      />
    </GeoJSONSource>
  );
}

/** Épingle fixe au centre de la carte : la pointe désigne le point exact. */
export function CenterPin() {
  return (
    <View pointerEvents="none" style={styles.layer} testID="refine-center-pin">
      <View style={styles.pin}>
        <View style={styles.head} />
        <View style={styles.stem} />
      </View>
    </View>
  );
}

const HEAD = 26;
const STEM = 14;

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center" },
  // La pointe (bas de la tige) tombe sur le centre exact de la carte.
  pin: { alignItems: "center", marginBottom: HEAD + STEM },
  head: {
    width: HEAD,
    height: HEAD,
    borderRadius: HEAD / 2,
    backgroundColor: MAP_COLORS.routeLine,
    borderWidth: 4,
    borderColor: MAP_COLORS.halo,
    elevation: 4,
  },
  stem: { width: 3, height: STEM, backgroundColor: MAP_COLORS.routeLine, borderRadius: 2 },
});
