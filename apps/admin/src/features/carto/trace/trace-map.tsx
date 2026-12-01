"use client";

// Carte du tracé en cours : la ligne parcourue et la position actuelle.
// Chargée via next/dynamic ssr:false (MapLibre ne tourne pas côté serveur).

import "maplibre-gl/dist/maplibre-gl.css";
import type { LonLat } from "@teko/maps";
import { useEffect, useRef } from "react";
import { DEFAULT_CENTER, TILES_URL } from "../../../config";
import { TekoMapController } from "../../../lib/map-controller";

export interface TraceMapProps {
  points: LonLat[];
  /** En revue : cadre tout le tracé ; sinon suit la dernière position. */
  review: boolean;
}

export default function TraceMap({ points, review }: TraceMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<TekoMapController | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const map = new TekoMapController(container, {
      tilesUrl: TILES_URL,
      communityTiles: true,
      center: DEFAULT_CENTER,
      zoom: 15,
    });
    mapRef.current = map;
    return () => {
      mapRef.current = null;
      map.destroy();
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const last = points.at(-1) ?? null;
    map.setRoute(points.length >= 2 ? points : []);
    map.setClientPosition(review ? null : last);
    if (review && points.length >= 2) map.fitTo(points, 80);
    else if (last) map.fitTo([last], 150);
  }, [points, review]);

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label="Carte du tracé en cours"
      className="h-full w-full"
      data-testid="trace-map"
    />
  );
}
