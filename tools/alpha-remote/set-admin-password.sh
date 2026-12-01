#!/usr/bin/env bash
# OBSOLÈTE depuis le 1er décembre 2026 : la console ne passe plus par un mot de
# passe de passerelle (administrateurs invités par adresse e-mail). Gardé pour
# un retour arrière vers l’ancienne passerelle.
# Pose ou remplace le mot de passe de la passerelle pour un identifiant de la
# console (ops, finance, superadmin…). À lancer sur le VPS, dans un terminal :
# le mot de passe est saisi sans écho, jamais affiché ni journalisé ; seul son
# hachage bcrypt est écrit dans le fichier privé.
set -euo pipefail
umask 077
user=${1:?Identifiant attendu : ops, finance ou superadmin}
[[ "$user" =~ ^[a-z]{3,16}$ ]] || { echo "Identifiant invalide" >&2; exit 1; }
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.."
file=.local/alpha-remote/admin-passwords
test -f "$file"
read -r -s -p "Mot de passe pour « $user » (12 caractères au moins) : " first; echo
read -r -s -p "Encore une fois : " second; echo
[[ "$first" == "$second" ]] || { echo "Les deux saisies diffèrent" >&2; exit 1; }
(( ${#first} >= 12 )) || { echo "Mot de passe trop court" >&2; exit 1; }
hash=$(printf '%s' "$first" | docker exec -i teko-alpha-vps-gateway-1 caddy hash-password)
unset first second
[[ "$hash" == \$2* ]] || { echo "Hachage inattendu" >&2; exit 1; }
tmp=$(mktemp "$file.XXXXXX")
grep -v "^$user " "$file" >"$tmp" || true
printf '%s %s\n' "$user" "$hash" >>"$tmp"
# Écriture sur place : le fichier est monté tel quel dans la passerelle.
cat "$tmp" >"$file"
rm -f "$tmp"
docker restart teko-alpha-vps-gateway-1 >/dev/null
echo "Mot de passe de « $user » enregistré, passerelle relancée."
