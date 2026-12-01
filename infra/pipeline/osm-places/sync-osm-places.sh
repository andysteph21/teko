#!/usr/bin/env bash
# Synchronise public.osm_places (lieux nommés OSM, ODbL) avec l'extrait Gabon.
# Étapes : filtre osmium → GeoJSONSeq → CSV (places.py) → chargement dans
# private.osm_places_staging → private.apply_osm_places_staging(), le tout
# en une transaction. Les lieux absents de l'extrait sont désactivés, jamais
# supprimés ; un lieu mis en brouillon par Ops le reste.
# Entrée : infra/_data/osm/gabon-latest.osm.pbf (ou $1)
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
DATA="$ROOT/infra/_data"
SRC="$(realpath -m "${1:-$DATA/osm/gabon-latest.osm.pbf}")"
WORK="$DATA/osm-places"
DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
OSMIUM_IMAGE="${OSMIUM_IMAGE:-iboates/osmium:latest}"
mkdir -p "$WORK"

[ -f "$SRC" ] || { echo "Extract manquant : $SRC" >&2; exit 1; }
case "$SRC" in
  "$DATA"/*) REL="${SRC#"$DATA"/}" ;;
  *) echo "L'extrait doit se trouver sous $DATA" >&2; exit 1 ;;
esac

# DB_CONTAINER désigne le conteneur de la base (VPS) ; sinon psql local si
# présent, sinon le conteneur de la stack Supabase locale.
if [ -z "${DB_CONTAINER:-}" ] && command -v psql >/dev/null; then
  run_psql() { psql "$DB_URL" -v ON_ERROR_STOP=1 -q -t -A; }
else
  DB_CONTAINER="${DB_CONTAINER:-supabase_db_teko}"
  run_psql() { docker exec -i "$DB_CONTAINER" psql -U postgres -v ON_ERROR_STOP=1 -q -t -A; }
fi

mapfile -t FILTERS < <(python3 "$ROOT/infra/pipeline/osm-places/places.py" --filters)

echo "→ Filtre des lieux nommés…"
docker run --rm -v "$DATA":/data "$OSMIUM_IMAGE" \
  tags-filter "/data/$REL" "${FILTERS[@]}" -o /data/osm-places/lieux.osm.pbf --overwrite
docker run --rm -v "$DATA":/data "$OSMIUM_IMAGE" \
  export /data/osm-places/lieux.osm.pbf --add-unique-id=type_id -f geojsonseq \
  -o /data/osm-places/lieux.geojsonseq --overwrite

python3 "$ROOT/infra/pipeline/osm-places/places.py" "$WORK/lieux.geojsonseq" > "$WORK/lieux.csv"

echo "→ Chargement et application…"
{
  echo "begin;"
  echo "truncate private.osm_places_staging;"
  echo "copy private.osm_places_staging (osm_ref, name, category, salience, lon, lat) from stdin with (format csv);"
  cat "$WORK/lieux.csv"
  echo '\.'
  echo "select private.apply_osm_places_staging();"
  echo "commit;"
} | run_psql
echo "✓ Lieux OSM synchronisés."
