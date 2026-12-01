#!/usr/bin/env bash
# Fond de carte : extract Gabon → gabon.pmtiles (schéma OpenMapTiles).
# Utilise l'image docker officielle Planetiler — pas de Java à installer.
# Sortie : infra/_data/tiles/gabon.pmtiles (ou TILES_OUT, chemin sous infra/_data,
# utilisé par la mise à jour planifiée pour construire hors du dossier servi).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"
DATA="$ROOT/infra/_data"
OSM="$DATA/osm/gabon-latest.osm.pbf"
OUT="$(realpath -m "${TILES_OUT:-$DATA/tiles/gabon.pmtiles}")"
case "$OUT" in
  "$DATA"/*) ;;
  *) echo "TILES_OUT doit se trouver sous $DATA" >&2; exit 1 ;;
esac
mkdir -p "$(dirname "$OUT")"

[ -f "$OSM" ] || { echo "Extract manquant — lancez pipeline/extract/download-extract.sh" >&2; exit 1; }

echo "→ Planetiler : $OSM → $OUT"
docker run --rm \
  -v "$DATA":/data \
  -e JAVA_TOOL_OPTIONS="${PLANETILER_JAVA_OPTS:--Xmx2g}" \
  "${PLANETILER_IMAGE:-ghcr.io/onthegomap/planetiler:latest}" \
  --osm-path=/data/osm/gabon-latest.osm.pbf \
  --output="/data/${OUT#"$DATA"/}" \
  --download --fetch-wikidata=false \
  --force

ls -lh "$OUT"
echo "✓ Fond PMTiles prêt."
