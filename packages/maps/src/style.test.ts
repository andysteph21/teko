import { describe, expect, it } from "vitest";
import {
  clientPositionToGeoJson,
  landmarksToGeoJson,
  routeToGeoJson,
  vehiclesToGeoJson,
} from "./geojson";
import { buildMapStyle, TEKO_SOURCES } from "./style";
import { MAP_COLORS } from "./tokens";

type Layer = {
  id: string;
  type: string;
  source?: string;
  minzoom?: number;
  paint?: Record<string, unknown>;
  layout?: Record<string, unknown>;
};
const layers = (s: Record<string, unknown>) => s.layers as Layer[];
const layer = (s: Record<string, unknown>, id: string) => layers(s).find((l) => l.id === id)!;

describe("buildMapStyle", () => {
  it("branche les repères et les routes Teko sans ajouter de texte en mode éco", () => {
    const options = { tilesUrl: "https://tiles.example/gabon", communityTiles: true };
    const style = buildMapStyle(options);
    expect(style.sources).toMatchObject({
      "teko-validated-roads": { type: "vector", url: "https://tiles.example/teko_roads" },
      "teko-validated-landmarks": { type: "vector", url: "https://tiles.example/teko_landmarks" },
      "osm-places": {
        type: "vector",
        url: "https://tiles.example/osm_places",
        attribution: "© les contributeurs OpenStreetMap",
      },
    });
    expect(layer(style, "teko-validated-road-line")).toMatchObject({
      "source-layer": "teko_roads",
    });
    expect(style.sprite).toBe("https://tiles.example/sprite/teko");
    const major = layer(style, "teko-validated-landmark-major");
    expect(major).toMatchObject({ type: "symbol", "source-layer": "teko_landmarks", minzoom: 11 });
    expect(layer(style, "osm-place-major")).toMatchObject({
      source: "osm-places",
      "source-layer": "osm_places",
      minzoom: 11,
    });
    // Paliers entrelacés : un lieu OSM majeur passe devant un repère Teko mineur.
    const ids = layers(style).map((l) => l.id);
    expect(ids.indexOf("osm-place-major")).toBeLessThan(ids.indexOf("teko-validated-landmark-mid"));
    expect(JSON.stringify(major.layout?.["icon-image"])).toContain("landmark-");
    expect(major.layout?.["text-field"]).toEqual(["get", "name"]);
    expect(major.paint?.["text-color"]).toBe("#3D0F5C");
    expect(major.layout?.["text-variable-anchor"]).toEqual(["top", "right", "left", "bottom"]);
    expect(layer(style, "teko-validated-landmark-mid").minzoom).toBe(12.5);
    expect(layer(style, "teko-validated-landmark-minor").minzoom).toBe(14);
    const eco = buildMapStyle({ ...options, eco: true });
    expect(eco.sprite).toBe("https://tiles.example/sprite/teko");
    expect(layer(eco, "teko-validated-landmark-major").layout?.["icon-image"]).toBeDefined();
    expect(layer(eco, "teko-validated-landmark-major").layout?.["text-field"]).toBeUndefined();
  });

  it("contient les 4 sources Teko et le fond du langage carte", () => {
    const s = buildMapStyle({ eco: true });
    const sources = s.sources as Record<string, unknown>;
    for (const id of Object.values(TEKO_SOURCES)) expect(sources[id]).toBeDefined();
    expect(layer(s, "teko-background").paint?.["background-color"]).toBe(MAP_COLORS.background);
  });

  it("respecte le langage carte des maquettes : magenta client, ambre repères, violet itinéraire, teal véhicules", () => {
    const s = buildMapStyle({ eco: true });
    expect(layer(s, "teko-client-dot").paint?.["circle-color"]).toBe("#8C238A");
    expect(layer(s, "teko-landmarks-dot").paint?.["circle-color"]).toBe("#F5A623");
    expect(layer(s, "teko-route-line").paint?.["line-color"]).toBe("#5A1A80");
    expect(layer(s, "teko-vehicles-dot").paint?.["circle-color"]).toBe("#00BFA5");
  });

  it("mode éco allégé : tuiles plafonnées à z13 (sur-zoom), couches minimales, muet", () => {
    const s = buildMapStyle({ eco: true, tilesUrl: "https://tiles.example/gabon" });
    expect((s.sources as Record<string, unknown>).basemap).toMatchObject({
      type: "vector",
      maxzoom: 13,
      attribution: "© OpenMapTiles © les contributeurs OpenStreetMap",
    });
    const ids = layers(s).map((l) => l.id);
    expect(ids).toContain("eco-roads-minor");
    expect(ids).toContain("eco-roads-major");
    expect(ids).not.toContain("basemap-buildings");
    expect(ids).not.toContain("basemap-landcover");
    expect(layers(s).some((l) => l.layout?.["text-field"] !== undefined)).toBe(false);
    expect(s.glyphs).toBeUndefined();
  });

  it("mode éco hors-ligne (sans URL) : fond uni, aucune source de tuiles", () => {
    const s = buildMapStyle({ eco: true });
    expect((s.sources as Record<string, unknown>).basemap).toBeUndefined();
  });

  it("mode normal : la source de tuiles Martin est branchée, avec les attributions OpenMapTiles et OSM", () => {
    const s = buildMapStyle({ tilesUrl: "https://tiles.example/teko.json" });
    expect((s.sources as Record<string, unknown>).basemap).toMatchObject({
      type: "vector",
      url: "https://tiles.example/teko.json",
      attribution: "© OpenMapTiles © les contributeurs OpenStreetMap",
    });
  });

  it("pas de couche texte sans glyphes (MapLibre la refuserait) — l'éco reste muet", () => {
    expect(layers(buildMapStyle({ eco: true })).some((l) => l.type === "symbol")).toBe(false);
    const withGlyphs = buildMapStyle({
      eco: true,
      glyphsUrl: "https://tiles.example/glyphs/{fontstack}/{range}.pbf",
    });
    expect(layers(withGlyphs).some((l) => l.type === "symbol")).toBe(true);
  });

  it("mode normal : les glyphes sont dérivés de l'origine du serveur de tuiles", () => {
    const s = buildMapStyle({ tilesUrl: "http://tiles.example:3333/gabon" });
    expect(s.glyphs).toBe("http://tiles.example:3333/font/{fontstack}/{range}");
  });

  it("étiquettes hiérarchisées par zoom : localités < équipements majeurs < quartier", () => {
    const s = buildMapStyle({ tilesUrl: "https://t.example/gabon" });
    const min = (id: string) => (layer(s, id) as unknown as { minzoom: number }).minzoom;
    expect(min("labels-localites-majeures")).toBeLessThan(min("labels-equipements-majeurs"));
    expect(min("labels-equipements-majeurs")).toBeLessThan(min("labels-equipements-quartier"));
    expect(min("labels-rues-majeures")).toBeLessThan(min("labels-rues"));
    const filtre = JSON.stringify(layer(s, "labels-equipements-majeurs"));
    expect(filtre).toContain("hospital");
    expect(filtre).toContain('"symbol-sort-key"');
  });

  it("labelDensity règle le padding de collision et retarde/avance les équipements", () => {
    const dense = buildMapStyle({ tilesUrl: "https://t.example/gabon", labelDensity: "dense" });
    const faible = buildMapStyle({ tilesUrl: "https://t.example/gabon", labelDensity: "faible" });
    const pad = (s: Record<string, unknown>, id: string) =>
      (layer(s, id) as unknown as { layout: Record<string, number> }).layout["text-padding"];
    const min = (s: Record<string, unknown>, id: string) =>
      (layer(s, id) as unknown as { minzoom: number }).minzoom;
    expect(pad(dense, "labels-quartiers")).toBeLessThan(pad(faible, "labels-quartiers")!);
    expect(min(dense, "labels-equipements-quartier")).toBeLessThan(
      min(faible, "labels-equipements-quartier"),
    );
  });

  it("l'itinéraire est liseré : casing blanc juste sous la ligne violette (token)", () => {
    const all = layers(buildMapStyle({ eco: true }));
    const iCasing = all.findIndex((l) => l.id === "teko-route-casing");
    const iLine = all.findIndex((l) => l.id === "teko-route-line");
    expect(iCasing).toBeGreaterThan(-1);
    expect(iLine).toBe(iCasing + 1);
    expect(all[iCasing]!.paint?.["line-color"]).toBe(MAP_COLORS.halo);
  });

  it("vocabulaire étendu : favoris, routes à confirmer, zones de départ", () => {
    const s = buildMapStyle({ tilesUrl: "https://t.example/gabon" });
    const srcs = s.sources as Record<string, unknown>;
    expect(srcs["teko-saved-places"]).toBeDefined();
    expect(srcs["teko-proposed-roads"]).toBeDefined();
    expect(srcs["teko-departure-hotspots"]).toBeDefined();
    expect(layer(s, "teko-proposed-roads-line").paint?.["line-dasharray"]).toBeDefined();
    expect(JSON.stringify(layer(s, "teko-proposed-roads-label"))).toContain("à confirmer");
    expect(layer(s, "teko-saved-places-dot").paint?.["circle-stroke-color"]).toBe("#8C238A");
    expect(layer(s, "teko-hotspots-halo").paint?.["circle-opacity"]).toBeLessThan(0.3);
  });

  it("repères proches : pastille Teko par catégorie, taille selon la saillance", () => {
    const s = buildMapStyle({ tilesUrl: "https://t.example/gabon" });
    const icon = layer(s, "teko-landmarks-icon");
    expect(JSON.stringify(icon.layout?.["icon-image"])).toContain("category");
    expect(JSON.stringify(icon.layout?.["icon-size"])).toContain("salience");
    expect(layer(s, "teko-landmarks-dot")).toBeUndefined();
    expect(layer(s, "teko-landmarks-letter")).toBeUndefined();
    expect(JSON.stringify(layer(s, "teko-vehicles-bearing"))).toContain("bearing");
  });

  it("sans planche de pastilles (éco hors-ligne) : cercle ambre et initiale en repli", () => {
    const s = buildMapStyle({ glyphsUrl: "https://t.example/font/{fontstack}/{range}" });
    expect(s.sprite).toBeUndefined();
    expect(JSON.stringify(layer(s, "teko-landmarks-dot").paint?.["circle-radius"])).toContain(
      "salience",
    );
    expect(JSON.stringify(layer(s, "teko-landmarks-letter"))).toContain("lettre");
    expect(layer(s, "teko-landmarks-icon")).toBeUndefined();
  });

  it("les repères Teko priorisent la saillance en cas de collision", () => {
    const s = buildMapStyle({ tilesUrl: "https://t.example/gabon" });
    const lm = layer(s, "teko-landmarks-label") as unknown as { layout: Record<string, unknown> };
    expect(JSON.stringify(lm.layout["symbol-sort-key"])).toContain("salience");
  });

  it("le point client est la couche la plus haute (toujours visible)", () => {
    const all = layers(buildMapStyle({ eco: true }));
    expect(all[all.length - 1]!.id).toBe("teko-client-dot");
  });
});

describe("convertisseurs GeoJSON", () => {
  it("landmarksToGeoJson décode la géométrie EWKB et garde nom/catégorie", () => {
    // Point (9.457, 0.399) EWKB LE + SRID — tel que renvoyé par PostgREST.
    const hex =
      "0101000020E6100000" +
      [9.457, 0.399]
        .map((v) => {
          const b = new ArrayBuffer(8);
          new DataView(b).setFloat64(0, v, true);
          return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
        })
        .join("");
    const fc = landmarksToGeoJson([
      {
        id: "l1",
        name: "Marché de Mont-Bouët",
        aliases: [],
        category: "market",
        geom: hex.toUpperCase(),
        salience: "9",
        usage_count: 3,
        photo_url: null,
      },
    ]);
    expect(fc.features).toHaveLength(1);
    const f = fc.features[0]!;
    expect(f.geometry).toEqual({ type: "Point", coordinates: [9.457, 0.399] });
    expect(f.properties).toMatchObject({
      kind: "landmark",
      name: "Marché de Mont-Bouët",
      salience: 9,
    });
  });

  it("routeToGeoJson : LineString, vide si moins de 2 points", () => {
    expect(routeToGeoJson([{ lon: 9.45, lat: 0.4 }]).features).toHaveLength(0);
    const fc = routeToGeoJson([
      { lon: 9.45, lat: 0.4 },
      { lon: 9.47, lat: 0.41 },
    ]);
    expect(fc.features[0]!.geometry).toEqual({
      type: "LineString",
      coordinates: [
        [9.45, 0.4],
        [9.47, 0.41],
      ],
    });
  });

  it("client et véhicules portent leur kind (pour le débogage/QA)", () => {
    expect(clientPositionToGeoJson({ lon: 9.45, lat: 0.4 }).features[0]!.properties.kind).toBe(
      "client",
    );
    const v = vehiclesToGeoJson([{ id: "d1", lon: 9.46, lat: 0.41, bearing: 90 }]);
    expect(v.features[0]!.properties).toMatchObject({ kind: "vehicle", bearing: 90 });
  });
});

describe("convertisseurs — vocabulaire étendu", () => {
  it("savedPlacesToGeoJson : D/T/★ selon le type", async () => {
    const { savedPlacesToGeoJson } = await import("./geojson.js");
    const fc = savedPlacesToGeoJson([
      { id: "1", kind: "home", label: "Maison", geom: { type: "Point", coordinates: [9.45, 0.4] } },
      {
        id: "2",
        kind: "work",
        label: "Bureau",
        geom: { type: "Point", coordinates: [9.46, 0.41] },
      },
      {
        id: "3",
        kind: "other",
        label: "Chez maman",
        geom: { type: "Point", coordinates: [9.47, 0.42] },
      },
    ]);
    expect(fc.features.map((f) => f.properties.lettre)).toEqual(["D", "T", "★"]);
  });

  it("proposedRoadsToGeoJson : LineString + support, lignes trop courtes ignorées", async () => {
    const { proposedRoadsToGeoJson } = await import("./geojson.js");
    const fc = proposedRoadsToGeoJson([
      {
        id: "a",
        coordinates: [
          { lon: 9.45, lat: 0.4 },
          { lon: 9.46, lat: 0.41 },
        ],
        supportCount: 14,
      },
      { id: "b", coordinates: [{ lon: 9.45, lat: 0.4 }] },
    ]);
    expect(fc.features).toHaveLength(1);
    expect(fc.features[0]!.properties).toMatchObject({ kind: "proposed_road", support: 14 });
  });

  it("landmarkLetter : catégorie connue et repli", async () => {
    const { landmarkLetter } = await import("./geojson.js");
    expect(landmarkLetter("pharmacy")).toBe("P");
    expect(landmarkLetter("inconnue")).toBe("●");
  });
});
