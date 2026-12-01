#!/usr/bin/env python3
"""Lieux nommés OpenStreetMap → CSV pour public.osm_places (ODbL).

Entrée : sortie GeoJSONSeq de `osmium export --add-unique-id=type_id` sur
l'extrait Gabon filtré (voir sync-osm-places.sh). Sortie : CSV sans en-tête
`osm_ref,name,category,salience,lon,lat`, chargé dans
private.osm_places_staging. Bibliothèque standard uniquement.

Usage :
  places.py --filters                 # expressions pour `osmium tags-filter`
  places.py lieux.geojsonseq > lieux.csv
"""

import csv
import json
import sys

# (clé, valeur) OSM → (catégorie Teko, poids de base). Le poids vient de la
# seule catégorie OSM : aucun signal d'usage Teko n'entre dans cette base.
RULES = {
    ("amenity", "fuel"): ("fuel_station", 7),
    ("amenity", "marketplace"): ("market", 8),
    ("amenity", "place_of_worship"): ("church", 5),
    ("amenity", "school"): ("school", 5),
    ("amenity", "college"): ("school", 6),
    ("amenity", "university"): ("school", 7),
    ("amenity", "pharmacy"): ("pharmacy", 6),
    ("amenity", "hospital"): ("building", 8),
    ("amenity", "clinic"): ("building", 6),
    ("amenity", "bank"): ("building", 5),
    ("amenity", "police"): ("building", 6),
    ("amenity", "townhall"): ("building", 7),
    ("amenity", "post_office"): ("building", 5),
    ("amenity", "ferry_terminal"): ("building", 7),
    ("amenity", "bus_station"): ("junction", 7),
    ("amenity", "bar"): ("bar", 3),
    ("amenity", "restaurant"): ("bar", 3),
    ("shop", "supermarket"): ("building", 6),
    ("shop", "mall"): ("building", 7),
    ("tourism", "hotel"): ("building", 5),
    ("aeroway", "terminal"): ("building", 9),
    ("railway", "station"): ("building", 8),
    ("junction", "roundabout"): ("roundabout", 8),
    ("leisure", "stadium"): ("building", 7),
    # Grand Libreville (retour d'Andy du 1er décembre 2026) : Akanda, Cap
    # Esterias, Owendo, Ntoum, Bambouchine… OSM y a peu de commerces ; les noms
    # de quartiers et de villages, les administrations et les petits commerces
    # de quartier y sont souvent les seuls repères disponibles.
    ("place", "suburb"): ("other", 7),
    ("place", "quarter"): ("other", 6),
    ("place", "neighbourhood"): ("other", 6),
    ("place", "village"): ("other", 7),
    ("place", "hamlet"): ("other", 5),
    ("place", "locality"): ("other", 5),
    ("office", "government"): ("building", 5),
    ("amenity", "courthouse"): ("building", 6),
    ("amenity", "fire_station"): ("building", 6),
    ("amenity", "community_centre"): ("building", 5),
    ("amenity", "doctors"): ("building", 4),
    ("amenity", "pub"): ("bar", 3),
    ("amenity", "cafe"): ("bar", 3),
    ("amenity", "fast_food"): ("bar", 3),
    ("shop", "convenience"): ("building", 4),
    ("shop", "bakery"): ("building", 4),
    ("shop", "hardware"): ("building", 4),
    ("shop", "car_repair"): ("building", 3),
    ("tourism", "guest_house"): ("building", 4),
    ("tourism", "attraction"): ("other", 6),
    ("leisure", "sports_centre"): ("building", 5),
}
GRID = 0.0015  # ~150 m : un seul lieu du même nom par maille.
TYPE_ORDER = {"n": 0, "w": 1, "r": 2}


def filters():
    """Expressions `nwr/clé=v1,v2` pour osmium tags-filter."""
    by_key = {}
    for key, value in RULES:
        by_key.setdefault(key, []).append(value)
    return [f"nwr/{key}={','.join(sorted(values))}" for key, values in sorted(by_key.items())]


def classify(tags):
    for key, value in RULES:
        if tags.get(key) == value:
            return RULES[(key, value)]
    return None


def centroid(geometry):
    """Moyenne des sommets (anneau extérieur pour une surface)."""
    kind, coords = geometry.get("type"), geometry.get("coordinates")
    if kind == "Point":
        return coords[0], coords[1]
    if kind == "LineString":
        points = coords
    elif kind == "Polygon":
        points = coords[0]
    elif kind == "MultiPolygon":
        points = coords[0][0]
    else:
        return None
    if len(points) > 1 and points[0] == points[-1]:
        points = points[:-1]  # anneau fermé : le premier sommet n'est compté qu'une fois
    if not points:
        return None
    return (sum(p[0] for p in points) / len(points), sum(p[1] for p in points) / len(points))


def sort_key(ref):
    return (TYPE_ORDER.get(ref[:1], 9), int(ref[1:]) if ref[1:].isdigit() else 0)


def places(features):
    """Lieux retenus, dédupliqués par nom et maille de 150 m (référence la plus ancienne)."""
    kept = {}
    for feature in sorted(features, key=lambda f: sort_key(str(f.get("id", "")))):
        ref = str(feature.get("id", ""))
        if ref[:1] not in TYPE_ORDER or not ref[1:].isdigit():
            continue
        tags = feature.get("properties") or {}
        kind = classify(tags)
        name = " ".join((tags.get("name:fr") or tags.get("name") or "").split())
        point = centroid(feature.get("geometry") or {})
        if not kind or point is None or not 3 <= len(name) <= 80:
            continue
        lon, lat = point
        key = (name.casefold(), round(lon / GRID), round(lat / GRID))
        kept.setdefault(key, (ref, name, kind[0], kind[1], round(lon, 7), round(lat, 7)))
    return sorted(kept.values(), key=lambda row: sort_key(row[0]))


def read_geojsonseq(stream):
    for line in stream:
        line = line.strip().lstrip("\x1e")
        if line:
            yield json.loads(line)


def main(argv):
    if argv[1:] == ["--filters"]:
        print("\n".join(filters()))
        return 0
    if len(argv) != 2:
        sys.stderr.write(__doc__)
        return 2
    with open(argv[1], encoding="utf-8") as stream:
        rows = places(read_geojsonseq(stream))
    writer = csv.writer(sys.stdout, lineterminator="\n")
    writer.writerows(rows)
    sys.stderr.write(f"{len(rows)} lieux nommés retenus.\n")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv))
