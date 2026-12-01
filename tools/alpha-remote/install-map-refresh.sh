#!/usr/bin/env bash
# Planifie la mise à jour hebdomadaire de la carte sur le VPS alpha :
# extrait OSM frais, lieux nommés OSM, routes Teko validées, graphe Valhalla
# et fond PMTiles (infra/pipeline/rebuild/refresh-map.sh).
# Créneau : dimanche 03 h 00 à Libreville (02 h 00 UTC), trafic le plus bas,
# avant la sauvegarde quotidienne de 04 h 30.
# À lancer en root sur le VPS, après un premier passage manuel réussi :
#   sudo systemctl start teko-alpha-map-refresh.service
#   journalctl -u teko-alpha-map-refresh -n 80 --no-pager
# Rejouable. Pour suspendre : systemctl disable --now teko-alpha-map-refresh.timer
set -euo pipefail
umask 077
[[ $EUID -eq 0 ]] || { echo "À lancer en root" >&2; exit 1; }
root=/opt/teko-alpha
local_dir="$root/.local/alpha-remote"
compose_env="$local_dir/vps-compose.env"
test -s "$compose_env"
test -x "$root/infra/pipeline/rebuild/refresh-map.sh"

# Dossier du graphe réellement monté dans valhalla (relatif au fichier compose).
valhalla_dir=$(sed -n 's/^ALPHA_VALHALLA_DATA=//p' "$compose_env" | tail -1)
valhalla_dir=${valhalla_dir:-../../infra/_data/valhalla/custom_files}
case "$valhalla_dir" in
  /*) ;;
  *) valhalla_dir=$(realpath -m "$root/tools/alpha-remote/$valhalla_dir") ;;
esac
site=$(sed -n 's/^ALPHA_SITE=//p' "$compose_env" | tail -1)
case "$site" in
  http://*|https://*|"") martin_url="http://127.0.0.1:58481/gabon" ;;
  *) martin_url="https://$site/gabon" ;;
esac

# Même image Valhalla que le service servi : un graphe construit par une autre
# version fait planter le conteneur à la bascule (vécu le 1er décembre 2026).
valhalla_image=$(sed -n 's/^ *image: *\(ghcr.io\/valhalla\/valhalla-scripted@sha256:[0-9a-f]*\).*/\1/p' \
  "$root/tools/alpha-remote/compose.vps.yml" | head -1)
test -n "$valhalla_image"

cat >"$local_dir/map-refresh.env" <<EOF
COMPOSE_ARGS=--env-file $compose_env -f $root/tools/alpha-remote/compose.vps.yml -f $root/tools/alpha-remote/compose.admin.yml
VALHALLA_DIR=$valhalla_dir
MARTIN_CHECK_URL=$martin_url
DB_CONTAINER=supabase_db_teko-alpha-remote
VALHALLA_IMAGE=$valhalla_image
EOF

cat >/etc/systemd/system/teko-alpha-map-refresh.service <<EOF
[Unit]
Description=Mise à jour de la carte du banc alpha Teko (OSM, Valhalla, fond)
After=docker.service
Requires=docker.service
[Service]
Type=oneshot
WorkingDirectory=$root
EnvironmentFile=$local_dir/map-refresh.env
ExecStart=$root/infra/pipeline/rebuild/refresh-map.sh
TimeoutStartSec=3h
Nice=10
IOSchedulingClass=idle
EOF
cat >/etc/systemd/system/teko-alpha-map-refresh.timer <<'EOF'
[Unit]
Description=Mise à jour hebdomadaire de la carte du banc alpha Teko
[Timer]
OnCalendar=Sun *-*-* 02:00:00 UTC
RandomizedDelaySec=15min
Persistent=true
[Install]
WantedBy=timers.target
EOF
systemctl daemon-reload
systemctl enable --now teko-alpha-map-refresh.timer
systemctl list-timers teko-alpha-map-refresh.timer --no-pager | sed -n 1,3p
