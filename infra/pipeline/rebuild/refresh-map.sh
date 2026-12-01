#!/usr/bin/env bash
# Mise à jour planifiée de la carte (hebdomadaire sur le VPS, voir
# tools/alpha-remote/install-map-refresh.sh) :
#   1. extrait OSM Gabon frais (Geofabrik) ;
#   2. lieux nommés OSM → public.osm_places (transaction, garde-fou) ;
#   3. conflation des routes Teko validées, graphe Valhalla et fond PMTiles
#      construits HORS des dossiers servis ;
#   4. contrôles avant bascule : taille du fond, itinéraire de référence à
#      Libreville sur un Valhalla temporaire ;
#   5. bascule, redémarrage de martin et valhalla seuls, contrôle après
#      bascule et retour automatique à la version précédente en cas d'échec.
# Les versions précédentes restent dans infra/_data/previous/.
#
# Variables (défauts = stack de dev infra/compose) :
#   COMPOSE_ARGS       arguments de `docker compose` désignant la stack
#   VALHALLA_DIR       dossier custom_files monté dans le service valhalla
#   MARTIN_CHECK_URL   TileJSON du fond servi par Martin
#   DB_URL / DB_CONTAINER  accès base (lieux OSM, routes Teko)
#   SKIP_DOWNLOAD=1    réutiliser l'extrait présent
#   CHECK_TRIES        essais du contrôle après bascule (3 s d'écart, défaut 60)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
DATA="$ROOT/infra/_data"
COMPOSE_ARGS="${COMPOSE_ARGS:--f $ROOT/infra/compose/docker-compose.yml}"
VALHALLA_DIR="$(realpath -m "${VALHALLA_DIR:-$DATA/valhalla/custom_files}")"
TILES="$DATA/tiles/gabon.pmtiles"
MARTIN_CHECK_URL="${MARTIN_CHECK_URL:-http://127.0.0.1:3333/gabon}"
VALHALLA_IMAGE="${VALHALLA_IMAGE:-ghcr.io/valhalla/valhalla-scripted:latest}"
NEXT="$DATA/next"
PREV="$DATA/previous"
STATUS=0

mkdir -p "$DATA"
exec 9>"$DATA/.refresh-map.lock"
flock -n 9 || { echo "Une mise à jour de la carte est déjà en cours." >&2; exit 1; }

log() { printf '%s %s\n' "$(date -u +%FT%TZ)" "$*"; }
# shellcheck disable=SC2086  # COMPOSE_ARGS est une liste d'arguments.
compose() { docker compose $COMPOSE_ARGS "$@"; }

# Itinéraire de référence : centre de Libreville → Mont-Bouët (≈ 2 à 6 km).
REF_ROUTE='{"locations":[{"lat":0.3925,"lon":9.4512},{"lat":0.4086,"lon":9.4588}],"costing":"auto","units":"kilometers"}'
# Lit une réponse /route sur l'entrée standard : longueur plausible ?
route_ok() {
  python3 -c 'import json,sys
km = json.load(sys.stdin)["trip"]["summary"]["length"]
sys.exit(0 if 1.0 <= km <= 12.0 else 1)' 2>/dev/null
}
route_query() { # $@ = préfixe de commande (vide ou compose exec), URL de base en dernier
  local base="${*: -1}"
  "${@:1:$#-1}" curl -fsS --max-time 20 --get --data-urlencode "json=$REF_ROUTE" "$base/route"
}

if [ "${SKIP_DOWNLOAD:-0}" != "1" ]; then
  log "→ Extrait OSM"
  "$ROOT/infra/pipeline/extract/download-extract.sh"
fi

log "→ Lieux nommés OSM"
"$ROOT/infra/pipeline/osm-places/sync-osm-places.sh" || { log "✗ Lieux OSM non synchronisés"; STATUS=1; }

log "→ Construction hors ligne (conflation, graphe, fond)"
rm -rf "$NEXT"
mkdir -p "$NEXT/valhalla" "$PREV"
"$ROOT/infra/pipeline/conflate/conflate.sh"
"$ROOT/infra/routing/valhalla/build-graph.sh" "$DATA/osm/gabon-teko.osm.pbf" "$NEXT/valhalla"
TILES_OUT="$NEXT/gabon.pmtiles" "$ROOT/infra/tiles/planetiler/build-tiles.sh"

log "→ Contrôles avant bascule"
new_size=$(stat -c %s "$NEXT/gabon.pmtiles")
old_size=$(stat -c %s "$TILES" 2>/dev/null || echo 0)
if [ "$new_size" -lt 5000000 ] || [ "$new_size" -lt $((old_size * 8 / 10)) ]; then
  log "✗ Fond suspect ($new_size octets, actuel $old_size) : bascule annulée"; exit 1
fi
test -s "$NEXT/valhalla/valhalla_tiles.tar" || { log "✗ Graphe Valhalla absent : bascule annulée"; exit 1; }
port=$((20000 + RANDOM % 20000))
cid=$(docker run -d --rm -p "127.0.0.1:$port:8002" -v "$NEXT/valhalla":/custom_files \
  -e serve_tiles=True -e use_tiles_ignore_pbf=True -e build_elevation=False \
  -e build_admins=False -e build_time_zones=False -e use_default_speeds_config=False \
  "$VALHALLA_IMAGE")
ok=1
for _ in $(seq 1 60); do
  route_query "http://127.0.0.1:$port" 2>/dev/null | route_ok && { ok=0; break; }
  sleep 3
done
docker stop "$cid" >/dev/null 2>&1 || true
[ "$ok" -eq 0 ] || { log "✗ Itinéraire de référence en échec sur le nouveau graphe : bascule annulée"; exit 1; }

swap_in() {
  rm -rf "$PREV/valhalla" "$PREV/gabon.pmtiles"
  [ -d "$VALHALLA_DIR" ] && mv "$VALHALLA_DIR" "$PREV/valhalla"
  mv "$NEXT/valhalla" "$VALHALLA_DIR"
  [ -f "$TILES" ] && cp -p "$TILES" "$PREV/gabon.pmtiles"
  mv -f "$NEXT/gabon.pmtiles" "$TILES"
}
roll_back() {
  log "↺ Retour à la version précédente"
  if [ -d "$PREV/valhalla" ]; then
    rm -rf "$VALHALLA_DIR.failed"; mv "$VALHALLA_DIR" "$VALHALLA_DIR.failed"
    mv "$PREV/valhalla" "$VALHALLA_DIR"
  fi
  [ -f "$PREV/gabon.pmtiles" ] && cp -p "$PREV/gabon.pmtiles" "$TILES"
  compose up -d --no-deps --force-recreate martin valhalla
}
services_ok() {
  local i tries="${CHECK_TRIES:-60}"
  for i in $(seq 1 "$tries"); do
    if route_query compose exec -T valhalla http://localhost:8002 2>/dev/null | route_ok \
      && curl -fsS --max-time 10 "$MARTIN_CHECK_URL" >/dev/null; then
      return 0
    fi
    [ "$i" -lt "$tries" ] && sleep 3
  done
  return 1
}

log "→ Bascule"
swap_in
compose up -d --no-deps --force-recreate martin valhalla
if ! services_ok; then
  roll_back
  services_ok || log "✗ Services toujours indisponibles après retour arrière"
  exit 1
fi
rm -rf "$NEXT"
log "✓ Carte mise à jour (fond $new_size octets)."
exit "$STATUS"
