# Licence des données cartographiques Teko

**Décision du 20 août 2026** (règle la question share-alike ODbL soulevée dans
`docs/architecture/08` / backlog OSM-01·02).

## Couches servies par Martin

| Source | Contenu | Licence |
|---|---|---|
| `gabon` (PMTiles) | Fond de carte dérivé d'OpenStreetMap (extract Geofabrik), schéma OpenMapTiles | **ODbL 1.0** — © les contributeurs OpenStreetMap ; schéma **CC-BY 4.0** — © OpenMapTiles |
| `teko_roads` | Routes collaboratives Teko validées (tracés GPS chauffeurs, revue admin) | **ODbL 1.0** — publiée ouvertement |
| `teko_landmarks` | Repères de la communauté Teko validés (nom, catégorie, position) | Base **propre à Teko**, distincte d'OSM |
| `osm_places` | Lieux nommés d'OpenStreetMap, rafraîchis chaque semaine | **ODbL 1.0** — © les contributeurs OpenStreetMap |
| `landmarks` | Vue combinée des deux précédentes, pour les APK antérieurs au 1er décembre 2026 | Rendu seulement ; chaque base garde sa licence |
| `zones` | Zones de service Teko | Donnée opérationnelle Teko |

## Pourquoi `teko_roads` est ODbL

Le graphe de routing (`gabon-teko.osm.pbf`) fusionne les routes Teko dans les
données OSM : c'est une **base dérivée** au sens de l'ODbL, et son usage public
(itinéraires servis aux utilisateurs) déclenche le partage à l'identique. La
couche `teko_roads` est donc publiée sous ODbL : elle est déjà servie
publiquement par Martin (`/teko_roads/{z}/{x}/{y}`), et un export complet
(GeoJSON) est fourni sur demande — voir `pipeline/conflate/conflate.sh`, qui
produit exactement cet export.

Restent **internes** (bases séparées, jamais fusionnées à OSM) : la saillance,
les compteurs d'usage, les alias et photos des repères, et toute donnée liée
aux courses.

## Repères Teko et lieux OSM : deux bases (1er décembre 2026)

Jusqu'au 1er décembre, les 1 695 lieux nommés importés d'OSM le 11 novembre
partageaient la table des repères Teko, avec un dédoublonnage qui comblait
l'une par l'autre : la couche de repères devenait sans doute une base
dérivée d'OSM. Depuis la migration `20261201090000_alpha_reperes_osm_separes`,
les lieux OSM vivent dans `osm_places` (ODbL, alimentée uniquement par
`infra/pipeline/osm-places`) et les repères Teko dans `teko_landmarks`.
Aucune donnée comportementale Teko (usage, saillance apprise, alias, photos)
n'est écrite dans `osm_places`. La recherche et la carte présentent les deux
bases côte à côte, sans fusion.

## Attribution

Toute carte affichée publiquement porte « © OpenMapTiles © les contributeurs
OpenStreetMap » (fond) et « © les contributeurs OpenStreetMap » (lieux OSM,
y compris en mode éco sans fond), intégrées au style `@teko/maps`, contrôle
compact — OSM-02.

La stratégie de **contribution amont** (upload des routes vers OSM, dédupe par
`osm_way_id`) reste reportée post-MVP — backlog OSM-01.
