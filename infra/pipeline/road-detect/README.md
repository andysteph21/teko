# Détection de routes (traces chauffeurs → propositions)

Chaîne du 1er décembre 2026 (plan « Expérience admin pour la prochaine alpha », axe 2) :

1. **Traces** : `public.harvest_gps_traces()` (pg_cron, toutes les 30 min) assemble en `gps_traces` les courses terminées des chauffeurs qui ont accepté la carte collaborative. Conservation 90 jours (`app_config.gps_trace_retention_days`).
2. **Détection** : `detect-roads.sh` (ce dossier), une fois par nuit. `detect.py` demande à Valhalla (`trace_attributes`, `map_snap`) quels points sont sur le réseau ; les suites de points à plus de 25 m du réseau (au moins 3 points, 60 m) deviennent des tronçons, regroupés en couloirs (distance moyenne ≤ 25 m). Chaque couloir compte ses passages et ses chauffeurs distincts.
3. **Application** : `private.apply_road_detection()` crée ou met à jour `road_proposals` (compteurs en absolu). Jamais de proposition rejetée ou intégrée reproposée ; un couloir déjà couvert par un segment validé est ignoré.
4. **État** : un trigger classe chaque proposition en « suggestion » ou « en attente de validation » selon `app_config.road_detect_thresholds` (alpha : 3 passages, 2 chauffeurs, 21 jours ; bêta : 10 / 5 / 21).

Licence : la géométrie proposée vient des traces Teko, jamais d’OSM ; traces, compteurs et propositions non validées restent internes (`infra/tiles/martin/LICENCE-DONNEES.md`).

## Lancer

```bash
# Local (banc), Valhalla sur :8002
DB_URL=postgresql://postgres:postgres@127.0.0.1:58322/postgres infra/pipeline/road-detect/detect-roads.sh

# VPS : Valhalla n'est joignable que sur le réseau docker privé
DB_CONTAINER=<conteneur db> VALHALLA_NETWORK=teko-alpha-remote-private \
  VALHALLA_URL=http://valhalla:8002 infra/pipeline/road-detect/detect-roads.sh
```

Prend le verrou `infra/_data/.refresh-map.lock` : ne tourne jamais pendant la bascule hebdomadaire de `refresh-map.sh`. Planification proposée : chaque nuit à 05 h 30 heure de Libreville (04 h 30 UTC), par le cron de l’hôte, hors du créneau de `refresh-map.sh` (dimanche 2 h à 4 h UTC). Si le verrou est pris, la détection est reportée à la nuit suivante.

## Tests

`python3 infra/pipeline/road-detect/test_detect.py` (CI carto) et `supabase/tests/e2e/road-detect.test.ts` (application en base).
