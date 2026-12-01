// Pastille Teko — marqueur des repères (décision du 12 novembre 2026) :
// carré arrondi ambre, pictogramme violet nuit par catégorie, taille selon
// la saillance. Les images viennent de la planche servie par Martin
// (/sprite/teko), dessinée dans infra/tiles/martin/sprites/teko.

import type { Layer } from "./helpers";

export const LANDMARK_SPRITE = "teko";
export const LANDMARK_LABEL_COLOR = "#3D0F5C";

/** Nom d'image de la planche pour une catégorie de repère. */
export const landmarkIcon = ["concat", "landmark-", ["coalesce", ["get", "category"], "other"]];

const salience = ["to-number", ["get", "salience"], 0];

interface Tier {
  id: string;
  filter: unknown[];
  minzoom: number;
  size: number;
}

/** Le repère connu de tous apparaît plus tôt et plus gros. */
const TIERS: Tier[] = [
  { id: "major", filter: [">=", salience, 7], minzoom: 11, size: 1.05 },
  {
    id: "mid",
    filter: ["all", [">=", salience, 5], ["<", salience, 7]],
    minzoom: 12.5,
    size: 0.9,
  },
  { id: "minor", filter: ["<", salience, 5], minzoom: 14, size: 0.75 },
];

export interface LandmarkLabelContext {
  font: string;
  halo: Record<string, unknown>;
  /** Faux en éco ou sans glyphes : pastille seule, aucun texte téléchargé. */
  labels: boolean;
}

/** Deux bases distinctes servies par Martin (décision du 1er décembre 2026) :
 *  repères de la communauté Teko et lieux nommés OpenStreetMap (ODbL). */
export const PLACE_TILE_SOURCES = [
  {
    prefix: "teko-validated-landmark",
    source: "teko-validated-landmarks",
    layer: "teko_landmarks",
  },
  { prefix: "osm-place", source: "osm-places", layer: "osm_places" },
] as const;

/** Repères et lieux validés servis en tuiles : trois paliers de saillance,
 *  élagage par collision. Paliers entrelacés (majeurs des deux bases, puis
 *  moyens…) : l'ordre des couches fixe la priorité de placement. */
export function validatedLandmarkLayers(ctx: LandmarkLabelContext): Layer[] {
  return TIERS.flatMap((tier) => PLACE_TILE_SOURCES.map((src) => tierLayer(tier, src, ctx)));
}

function tierLayer(
  tier: Tier,
  src: (typeof PLACE_TILE_SOURCES)[number],
  ctx: LandmarkLabelContext,
): Layer {
  return {
    id: `${src.prefix}-${tier.id}`,
    type: "symbol",
    source: src.source,
    "source-layer": src.layer,
    minzoom: tier.minzoom,
    filter: tier.filter,
    layout: {
      "icon-image": landmarkIcon,
      "icon-size": ["interpolate", ["linear"], ["zoom"], 11, tier.size * 0.7, 16, tier.size],
      "icon-padding": 4,
      "symbol-sort-key": ["*", -1, salience],
      ...(ctx.labels
        ? {
            "text-field": ["get", "name"],
            "text-font": [ctx.font],
            // Mesure OPPO A15 du 17 novembre 2026 : avec un seul placement
            // (dessous), la moitié des pastilles perdaient leur nom. Quatre
            // placements possibles, puis le nom est omis s'il ne tient pas.
            "text-size": 11.5,
            "text-variable-anchor": ["top", "right", "left", "bottom"],
            "text-radial-offset": 1.15 * tier.size + 0.2,
            "text-justify": "auto",
            "text-max-width": 8,
            "text-padding": 1,
            "text-optional": true,
          }
        : {}),
    },
    paint: ctx.labels ? { "text-color": LANDMARK_LABEL_COLOR, ...ctx.halo } : {},
  };
}

/** Repères proches (source GeoJSON) : peu nombreux, toujours affichés. */
export function nearbyLandmarkIconLayer(source: string): Layer {
  return {
    id: "teko-landmarks-icon",
    type: "symbol",
    source,
    layout: {
      "icon-image": landmarkIcon,
      "icon-size": ["interpolate", ["linear"], salience, 0, 0.7, 10, 1.05],
      "icon-allow-overlap": true,
      "icon-ignore-placement": true,
    },
  };
}
