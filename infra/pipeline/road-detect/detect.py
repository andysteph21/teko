#!/usr/bin/env python3
"""Détection de routes absentes de la carte à partir des traces chauffeurs.

Entrée (stdin) : une trace par ligne, JSON
  {"id": "...", "driver_id": "...", "at": "2026-12-01T08:00:00Z",
   "coords": [[lon, lat], ...]}
(produit par detect-roads.sh depuis public.gps_traces, traces consenties).

Pour chaque trace, Valhalla (`trace_attributes`, shape_match « map_snap »)
dit quels points tombent sur le réseau routable (OSM + segments Teko
validés à la dernière reconstruction). Les suites de points HORS réseau
forment des tronçons candidats. Les tronçons proches sont regroupés en
couloirs ; chaque couloir compte ses passages et ses chauffeurs distincts.

Sortie (stdout) : CSV sans en-tête
  wkt,support_count,distinct_drivers,window_start,window_end,trace_ids
chargé dans private.road_detect_staging. Géométrie = la trace elle-même
(jamais une géométrie OSM, cf. LICENCE-DONNEES.md). Bibliothèque standard.

Usage :
  detect.py < traces.jsonl > couloirs.csv      # VALHALLA_URL (défaut :8002)
"""

import csv
import json
import math
import os
import sys
import urllib.request

OFFNET_M = 25.0      # point à plus de 25 m du réseau = hors réseau
MIN_POINTS = 3       # tronçon candidat : au moins 3 points consécutifs…
MIN_LENGTH_M = 60.0  # …et 60 m
CORRIDOR_M = 25.0    # deux tronçons à moins de 25 m en moyenne = même couloir
CHUNK_POINTS = 500   # trace_attributes limite la forme : envoi par morceaux
NO_ROAD_NEARBY = 171  # code Valhalla « aucun tronçon proche » : tout est hors réseau


def distance_m(a, b):
    """Haversine en mètres entre deux [lon, lat]."""
    r = 6371000.0
    lat1, lat2 = math.radians(a[1]), math.radians(b[1])
    dlat = lat2 - lat1
    dlon = math.radians(b[0] - a[0])
    s = math.sin(dlat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(dlon / 2) ** 2
    return 2 * r * math.asin(math.sqrt(s))


def length_m(coords):
    return sum(distance_m(coords[i], coords[i + 1]) for i in range(len(coords) - 1))


def offnet_runs(coords, offnet):
    """Suites de points hors réseau assez longues. `offnet[i]` vrai si le
    point i est hors réseau. Renvoie des listes de coordonnées."""
    runs, current = [], []
    for point, off in zip(coords, offnet):
        if off:
            current.append(point)
            continue
        runs.append(current)
        current = []
    runs.append(current)
    return [r for r in runs if len(r) >= MIN_POINTS and length_m(r) >= MIN_LENGTH_M]


def _point_to_segment_m(p, a, b):
    """Distance approchée (projection équirectangulaire locale) de p à [a, b]."""
    k = math.cos(math.radians(p[1]))
    ax, ay = (a[0] - p[0]) * k, a[1] - p[1]
    bx, by = (b[0] - p[0]) * k, b[1] - p[1]
    dx, dy = bx - ax, by - ay
    t = 0.0 if dx == dy == 0 else max(0.0, min(1.0, -(ax * dx + ay * dy) / (dx * dx + dy * dy)))
    x, y = ax + t * dx, ay + t * dy
    return math.hypot(x, y) * 111320.0


def mean_distance_m(piece, line):
    """Distance moyenne des points de `piece` à la polyligne `line`."""
    total = 0.0
    for p in piece:
        total += min(_point_to_segment_m(p, line[i], line[i + 1]) for i in range(len(line) - 1))
    return total / len(piece)


def cluster(pieces):
    """Regroupe les tronçons en couloirs. `pieces` : dicts {coords, driver_id,
    trace_id, at}. Le plus long tronçon d'un couloir en est le tracé."""
    corridors = []
    for piece in sorted(pieces, key=lambda p: -length_m(p["coords"])):
        for corridor in corridors:
            rep = corridor["coords"]
            if mean_distance_m(piece["coords"], rep) <= CORRIDOR_M:
                corridor["members"].append(piece)
                break
        else:
            corridors.append({"coords": piece["coords"], "members": [piece]})
    return corridors


def corridor_row(corridor):
    members = corridor["members"]
    times = sorted(m["at"] for m in members)
    wkt = "SRID=4326;LINESTRING(" + ",".join(f"{c[0]:.6f} {c[1]:.6f}" for c in corridor["coords"]) + ")"
    # Un passage = une trace : sortir deux fois du réseau dans le même
    # couloir au cours d'une même course ne compte qu'une fois.
    return [
        wkt,
        len({m["trace_id"] for m in members}),
        len({m["driver_id"] for m in members}),
        times[0],
        times[-1],
        json.dumps(sorted({m["trace_id"] for m in members})),
    ]


def _match_chunk(coords, url):
    """Drapeaux hors réseau d'un morceau, ou None si Valhalla refuse le
    morceau pour une autre raison qu'une absence de route (journalisé)."""
    body = json.dumps({
        "shape": [{"lat": c[1], "lon": c[0]} for c in coords],
        "costing": "auto",
        "shape_match": "map_snap",
        "filters": {"attributes": ["matched.type", "matched.distance_from_trace_point"],
                    "action": "include"},
    }).encode()
    request = urllib.request.Request(f"{url}/trace_attributes", data=body,
                                     headers={"Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(request, timeout=30) as response:
            matched = json.load(response).get("matched_points", [])
    except urllib.error.HTTPError as error:
        try:
            code = json.load(error).get("error_code")
        except ValueError:
            code = None
        if code == NO_ROAD_NEARBY:
            return [True] * len(coords)
        print(f"trace ignorée : Valhalla {error.code} (code {code})", file=sys.stderr)
        return None
    return offnet_flags(matched, len(coords))


def valhalla_offnet(coords, url):
    """Vrai pour chaque point hors réseau ; None si la trace est inexploitable."""
    return match_in_chunks(coords, lambda chunk: _match_chunk(chunk, url))


def match_in_chunks(coords, match):
    """Applique `match` par morceaux de CHUNK_POINTS ; None si un morceau échoue."""
    flags = []
    for start in range(0, len(coords), CHUNK_POINTS):
        chunk = coords[start:start + CHUNK_POINTS]
        if len(chunk) < 2:  # un point isolé en fin de trace : rien à apparier
            flags.extend([False] * len(chunk))
            continue
        part = match(chunk)
        if part is None:
            return None
        flags.extend(part)
    return flags


def offnet_flags(matched, n):
    flags = []
    for i in range(n):
        point = matched[i] if i < len(matched) else {}
        unmatched = point.get("type", "unmatched") == "unmatched"
        far = point.get("distance_from_trace_point", 0.0) > OFFNET_M
        flags.append(unmatched or far)
    return flags


def detect(traces, matcher):
    pieces = []
    for trace in traces:
        coords = trace["coords"]
        if len(coords) < MIN_POINTS:
            continue
        flags = matcher(coords)
        if flags is None:
            continue
        for run in offnet_runs(coords, flags):
            pieces.append({"coords": run, "driver_id": trace["driver_id"],
                           "trace_id": trace["id"], "at": trace["at"]})
    return [corridor_row(c) for c in cluster(pieces)]


def main():
    url = os.environ.get("VALHALLA_URL", "http://127.0.0.1:8002").rstrip("/")
    traces = [json.loads(line) for line in sys.stdin if line.strip()]
    writer = csv.writer(sys.stdout, lineterminator="\n")
    for row in detect(traces, lambda coords: valhalla_offnet(coords, url)):
        writer.writerow(row)


if __name__ == "__main__":
    main()
