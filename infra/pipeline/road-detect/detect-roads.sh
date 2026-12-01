#!/usr/bin/env bash
# Détection des routes absentes de la carte (1er décembre 2026).
# Traces consenties de la fenêtre (road_detect_thresholds.window_days) →
# map-matching Valhalla (detect.py) → couloirs hors réseau →
# private.apply_road_detection() met road_proposals à jour, en une
# transaction. Ne tourne jamais pendant la bascule de refresh-map.sh.
#
# Variables : DB_CONTAINER (VPS) ou DB_URL ; VALHALLA_URL (défaut :8002) ;
# VALHALLA_NETWORK : réseau docker où joindre Valhalla (VPS :
# teko-alpha-remote-private, avec VALHALLA_URL=http://valhalla:8002) —
# detect.py tourne alors dans un conteneur Python sur ce réseau.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
DATA="$ROOT/infra/_data"
HERE="$ROOT/infra/pipeline/road-detect"
WORK="$DATA/road-detect"
DB_URL="${DB_URL:-postgresql://postgres:postgres@127.0.0.1:54322/postgres}"
PYTHON_IMAGE="${PYTHON_IMAGE:-python:3.12-alpine}"
mkdir -p "$WORK"

if [ -z "${DB_CONTAINER:-}" ] && command -v psql >/dev/null; then
  run_psql() { psql "$DB_URL" -v ON_ERROR_STOP=1 -q -t -A; }
else
  DB_CONTAINER="${DB_CONTAINER:-supabase_db_teko}"
  run_psql() { docker exec -i "$DB_CONTAINER" psql -U postgres -v ON_ERROR_STOP=1 -q -t -A; }
fi

# Sans attente : si la mise à jour de la carte tourne, on repasse la nuit
# suivante plutôt que de retarder (et faire sauter) la bascule hebdomadaire.
exec 9>"$DATA/.refresh-map.lock"
flock -n 9 || { echo "Mise à jour de la carte en cours : détection reportée." >&2; exit 0; }

echo "→ Export des traces de la fenêtre…"
run_psql > "$WORK/traces.jsonl" <<'SQL'
select json_build_object(
         'id', t.id, 'driver_id', t.driver_id, 'at', t.created_at,
         'coords', (extensions.st_asgeojson(t.points)::json)->'coordinates')
  from public.gps_traces t
 where t.consented
   and t.created_at > now() - make_interval(days => coalesce(
     (select (value->>'window_days')::integer from public.app_config
       where key = 'road_detect_thresholds'), 21));
SQL
echo "  $(wc -l < "$WORK/traces.jsonl") traces"

echo "→ Map-matching et regroupement en couloirs…"
if [ -n "${VALHALLA_NETWORK:-}" ]; then
  docker run --rm -i --network "$VALHALLA_NETWORK" -e VALHALLA_URL \
    -v "$HERE":/app:ro "$PYTHON_IMAGE" python3 /app/detect.py \
    < "$WORK/traces.jsonl" > "$WORK/couloirs.csv"
else
  python3 "$HERE/detect.py" < "$WORK/traces.jsonl" > "$WORK/couloirs.csv"
fi
echo "  $(wc -l < "$WORK/couloirs.csv") couloirs hors réseau"

echo "→ Application aux propositions de routes…"
{
  echo "begin;"
  echo "truncate private.road_detect_staging;"
  echo "copy private.road_detect_staging (wkt, support_count, distinct_drivers, window_start, window_end, trace_ids) from stdin with (format csv);"
  cat "$WORK/couloirs.csv"
  echo '\.'
  echo "select private.apply_road_detection();"
  echo "truncate private.road_detect_staging;"
  echo "commit;"
} | run_psql
echo "✓ Propositions de routes à jour."
