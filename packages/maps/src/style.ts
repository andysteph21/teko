// Style MapLibre construit depuis les design tokens.
//
// Deux régimes, conformes à la contrainte de sobriété data :
//  - normal : fond de tuiles vectorielles auto-hébergées (Martin, ADR-10),
//    URL injectée par l'app (`tilesUrl`) ;
//  - éco    : tuiles plafonnées à z13 sans texte, ou AUCUNE tuile hors-ligne —
//    fond uni + couches Teko uniquement (rendu « carte allégée » de C-25).
//
// Les couches Teko (repères, itinéraire, véhicules, client) sont présentes
// dans les deux régimes, alimentées par des sources GeoJSON nommées.
// Détail des couches : src/style/ (eco-basemap, full-basemap, labels, teko-layers).

import { ecoBasemapLayers } from "./style/eco-basemap";
import { fullBasemapLayers } from "./style/full-basemap";
import type { FontStacks, Layer } from "./style/helpers";
import { basemapLabelLayers } from "./style/labels";
import { LANDMARK_SPRITE, validatedLandmarkLayers } from "./style/landmark-layers";
import { TEKO_SOURCES } from "./style/sources";
import { tekoOverlayLayers } from "./style/teko-layers";
import { MAP_COLORS } from "./tokens";

export { TEKO_SOURCES };

export interface MapStyleOptions {
  /** URL du style de fond (Martin/PMTiles) — ignorée en mode éco. */
  tilesUrl?: string;
  /** Couches collaboratives Martin pour les clients qui les affichent. */
  communityTiles?: boolean;
  /** Mode éco : fond uni, pas de requête tuiles (ni glyphes → pas de texte). */
  eco?: boolean;
  /** Glyphes. Défaut : dérivés de l'origine de `tilesUrl` (Martin sert
   *  /font/{fontstack}/{range}). */
  glyphsUrl?: string;
  /** Planche des pastilles de repères. Défaut : dérivée de l'origine de
   *  `tilesUrl` (Martin sert /sprite/teko). */
  spriteUrl?: string;
  /** Piles de polices servies par Martin (défaut : DejaVu du compose dev ;
   *  en prod, pointer les Noto déposées dans infra/_data/fonts). */
  fonts?: FontStacks;
  /** Densité des étiquettes (padding de collision + seuils de zoom des
   *  équipements) : "faible" pour les petits écrans/mode discret,
   *  "dense" pour l'admin desktop. Défaut "normale". */
  labelDensity?: "faible" | "normale" | "dense";
}

/** Glyphes : explicites, sinon dérivés du serveur de tuiles (Martin sert
 *  /font/{fontstack}/{range}). Jamais de glyphes en éco (pas de texte). */
function resolveGlyphsUrl(opts: MapStyleOptions, eco: boolean): string | undefined {
  if (opts.glyphsUrl) return opts.glyphsUrl;
  if (!eco && opts.tilesUrl) return `${new URL(opts.tilesUrl).origin}/font/{fontstack}/{range}`;
  return undefined;
}

/** Pastilles : explicites, sinon servies par le même Martin que les tuiles.
 *  Quelques kilo-octets chargés une fois — conservées en éco. */
function resolveSpriteUrl(opts: MapStyleOptions): string | undefined {
  if (opts.spriteUrl) return opts.spriteUrl;
  if (opts.tilesUrl) return `${new URL(opts.tilesUrl).origin}/sprite/${LANDMARK_SPRITE}`;
  return undefined;
}

/** Données OpenStreetMap (ODbL 1.0) : mention obligatoire. */
export const OSM_ATTRIBUTION = "© les contributeurs OpenStreetMap";
/** Fond Planetiler au schéma OpenMapTiles (CC-BY 4.0) : mention obligatoire. */
export const BASEMAP_ATTRIBUTION = `© OpenMapTiles ${OSM_ATTRIBUTION}`;

/** Source du fond OSM — attribution ODbL obligatoire (backlog OSM-02) ;
 *  en éco, `maxzoom: 13` : sur-zoom au-delà → zéro requête en zoomant. */
function basemapSource(tilesUrl: string, eco: boolean): Record<string, unknown> {
  return {
    type: "vector",
    url: tilesUrl,
    attribution: BASEMAP_ATTRIBUTION,
    ...(eco ? { maxzoom: 13 } : {}),
  };
}

function addCommunityTiles(
  { tilesUrl, communityTiles, eco }: MapStyleOptions,
  sources: Record<string, unknown>,
  layers: Layer[],
  labels: { halo: Record<string, unknown>; font: string; glyphsUrl?: string },
): void {
  if (!communityTiles || !tilesUrl) return;
  const { halo, font, glyphsUrl } = labels;
  const origin = new URL(tilesUrl).origin;
  sources["teko-validated-roads"] = { type: "vector", url: `${origin}/teko_roads` };
  sources["teko-validated-landmarks"] = { type: "vector", url: `${origin}/teko_landmarks` };
  // Base ODbL distincte : l'attribution OSM s'affiche aussi en mode éco, où
  // le fond de carte (et donc sa propre attribution) peut être absent.
  sources["osm-places"] = {
    type: "vector",
    url: `${origin}/osm_places`,
    attribution: OSM_ATTRIBUTION,
  };
  layers.push({
    id: "teko-validated-road-line",
    type: "line",
    source: "teko-validated-roads",
    "source-layer": "teko_roads",
    paint: { "line-color": "#6847A5", "line-width": 3, "line-opacity": 0.9 },
  });
  layers.push(...validatedLandmarkLayers({ halo, font, labels: !eco && Boolean(glyphsUrl) }));
}

/** Style complet (sources GeoJSON vides + couches Teko). Objet compatible
 *  `StyleSpecification` de MapLibre, typé large pour rester sans dépendance. */
export function buildMapStyle(opts: MapStyleOptions = {}): Record<string, unknown> {
  const eco = opts.eco ?? false;
  const emptyGeoJson = { type: "geojson", data: { type: "FeatureCollection", features: [] } };

  const glyphsUrl = resolveGlyphsUrl(opts, eco);
  const spriteUrl = resolveSpriteUrl(opts);
  const fonts = opts.fonts ?? { regular: "DejaVu Sans Book", bold: "DejaVu Sans Bold" };
  const densite = opts.labelDensity ?? "normale";
  // Le padding de collision est LE réglage de densité de MapLibre : plus il
  // est grand, plus les étiquettes s'espacent. Le décalage de zoom retarde
  // (ou avance) l'apparition des équipements.
  const padding = { faible: 26, normale: 14, dense: 6 }[densite];
  const zShift = { faible: 1, normale: 0, dense: -0.7 }[densite];
  const halo = { "text-halo-color": MAP_COLORS.halo, "text-halo-width": 1.7 };

  const sources: Record<string, unknown> = {
    [TEKO_SOURCES.landmarks]: { ...emptyGeoJson },
    [TEKO_SOURCES.route]: { ...emptyGeoJson, lineMetrics: true },
    [TEKO_SOURCES.vehicles]: { ...emptyGeoJson },
    [TEKO_SOURCES.client]: { ...emptyGeoJson },
  };
  const layers: Layer[] = [
    // Fond un cran plus profond que le token pour que la voirie liserée
    // ressorte ; éco hors-ligne (aucune tuile) : fond uni des maquettes.
    {
      id: "teko-background",
      type: "background",
      paint: { "background-color": eco && !opts.tilesUrl ? MAP_COLORS.background : "#EDECF5" },
    },
  ];

  if (opts.tilesUrl) {
    sources.basemap = basemapSource(opts.tilesUrl, eco);
    layers.push(...(eco ? ecoBasemapLayers() : fullBasemapLayers()));
    if (!eco && glyphsUrl) {
      layers.push(...basemapLabelLayers({ fonts, padding, zShift, halo }));
    }
  }

  addCommunityTiles(opts, sources, layers, { halo, font: fonts.bold, glyphsUrl });

  sources[TEKO_SOURCES.savedPlaces] = { ...emptyGeoJson };
  sources[TEKO_SOURCES.proposedRoads] = { ...emptyGeoJson };
  sources[TEKO_SOURCES.departureHotspots] = { ...emptyGeoJson };

  layers.push(...tekoOverlayLayers({ fonts, padding, halo, glyphsUrl, spriteUrl }));

  return {
    version: 8,
    name: eco ? "Teko éco" : "Teko",
    ...(glyphsUrl ? { glyphs: glyphsUrl } : {}),
    ...(spriteUrl ? { sprite: spriteUrl } : {}),
    sources,
    layers,
  };
}
