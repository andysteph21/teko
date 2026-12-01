// Carte native MapLibre (RN) — consomme le style @teko/maps (mêmes régimes
// éco/complet que le web). Base du rendu carte de l'app ; les surcouches
// dynamiques se posent en enfants (GeoJSONSource + Layer).

import {
  Camera,
  type CameraRef,
  Map as MapLibreMap,
  type ViewStateChangeEvent,
} from "@maplibre/maplibre-react-native";
import { bboxAround, buildMapStyle, type LonLat, type MapStyleOptions } from "@teko/maps";
import { type ReactNode, useCallback, useEffect, useMemo, useRef } from "react";
import type { NativeSyntheticEvent, StyleProp, ViewStyle } from "react-native";

export interface TekoMapViewProps {
  options?: MapStyleOptions;
  center: LonLat;
  zoom?: number;
  recenter?: LonLat | null;
  /** Points à garder à l'écran (résultats de recherche) : cadrage animé. */
  fitPoints?: LonLat[] | null;
  /** Centre de la carte une fois au repos (épingle centrale de l'affinage). */
  onCenterChange?: (center: LonLat) => void;
  /** Centre pendant le geste — affichage en direct, sans appel réseau. */
  onCenterMoving?: (center: LonLat) => void;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

type RegionEvent = NativeSyntheticEvent<ViewStateChangeEvent>;

function centerOf(event: RegionEvent): LonLat {
  const [lon, lat] = event.nativeEvent.center as unknown as [number, number];
  return { lon, lat };
}

export function TekoMapView(props: TekoMapViewProps) {
  const { options, center, zoom = 14, recenter, fitPoints, style, children } = props;
  const { onCenterChange, onCenterMoving } = props;
  const mapStyle = useMemo(
    () => buildMapStyle({ ...options, communityTiles: true }) as never,
    [options],
  );
  const camera = useRef<CameraRef>(null);
  const move = useCallback(() => {
    if (recenter) camera.current?.jumpTo({ center: [recenter.lon, recenter.lat] });
  }, [recenter]);
  useEffect(move, [move]);
  useEffect(() => {
    if (!fitPoints || fitPoints.length === 0) return;
    const [west, south, east, north] = bboxAround(fitPoints, 150);
    camera.current?.fitBounds([west, south, east, north], {
      duration: 400,
      padding: { top: 40, right: 40, bottom: 40, left: 40 },
    });
  }, [fitPoints]);
  return (
    <MapLibreMap
      mapStyle={mapStyle}
      style={style ?? styles.fill}
      onDidFinishLoadingMap={move}
      onRegionDidChange={
        onCenterChange ? (e: RegionEvent) => onCenterChange(centerOf(e)) : undefined
      }
      onRegionIsChanging={
        onCenterMoving ? (e: RegionEvent) => onCenterMoving(centerOf(e)) : undefined
      }
    >
      <Camera ref={camera} initialViewState={{ center: [center.lon, center.lat], zoom }} />
      {children}
    </MapLibreMap>
  );
}

const styles = { fill: { flex: 1 } } as const;
