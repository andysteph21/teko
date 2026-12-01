-- ============================================================================
-- Teko — Tests pgTAP : repères OSM séparés des repères Teko (1er déc. 2026)
-- Deux bases distinctes, vue de compatibilité, synchronisation de l'extrait.
-- ============================================================================
begin;
select plan(16);

insert into auth.users (instance_id, id, aud, role, email) values
  ('00000000-0000-0000-0000-000000000000','eeee1111-eeee-1111-eeee-111111111111','authenticated','authenticated','s11@test.local');

-- Un repère Teko et un lieu OSM existant (import d'avant la séparation).
insert into public.teko_landmarks (id, name, category, geom, status, salience) values
  ('a1111111-0000-0000-0000-000000000001', 'Carrefour Teko Séparé', 'junction',
   extensions.ST_SetSRID(extensions.ST_MakePoint(9.401, 0.351),4326), 'validated', 4);
insert into public.osm_places (id, osm_ref, name, category, geom, salience) values
  ('b2222222-0000-0000-0000-000000000002', 'legacy:b2222222-0000-0000-0000-000000000002',
   'Pharmacie Séparée OSM', 'pharmacy',
   extensions.ST_SetSRID(extensions.ST_MakePoint(9.402, 0.352),4326), 6),
  ('b3333333-0000-0000-0000-000000000003', 'w77', 'Gare Séparée OSM', 'building',
   extensions.ST_SetSRID(extensions.ST_MakePoint(9.403, 0.353),4326), 7);

-- ---- Séparation -------------------------------------------------------------
select throws_ok(
  $$insert into public.teko_landmarks (name, category, geom, provenance)
    values ('Interdit', 'other', extensions.ST_SetSRID(extensions.ST_MakePoint(9,0),4326), 'osm')$$,
  '23514', null, 'la base Teko refuse un lieu de provenance OSM');
select throws_ok(
  $$insert into public.landmarks (name, category, geom, provenance)
    values ('Interdit', 'other', extensions.ST_SetSRID(extensions.ST_MakePoint(9,0),4326), 'osm')$$,
  '22023', null, 'la vue ne crée pas de lieu OSM');
select is(
  (select provenance::text from public.landmarks where name = 'Pharmacie Séparée OSM'),
  'osm', 'la vue présente les lieux OSM avec leur provenance');

-- ---- Synchronisation --------------------------------------------------------
insert into private.osm_places_staging values
  ('n501', 'Pharmacie Séparée OSM', 'pharmacy', 6, 9.4021, 0.3521),
  ('w77',  'Gare Séparée OSM (nouveau nom)', 'building', 7, 9.403, 0.353),
  ('n502', 'Marché Nouveau OSM', 'market', 8, 9.404, 0.354);
update public.osm_places set status = 'draft' where osm_ref = 'w77';
update public.osm_places set active = false where osm_ref not in ('w77')
  and osm_ref not like 'legacy:b2222222%';

select is(
  (private.apply_osm_places_staging() ->> 'inserted')::int, 1,
  'un nouveau lieu est ajouté');
select is(
  (select osm_ref from public.osm_places where id = 'b2222222-0000-0000-0000-000000000002'),
  'n501', 'un import ancien est rattaché à son objet OSM, identifiant conservé');
select is(
  (select name from public.osm_places where osm_ref = 'w77'),
  'Gare Séparée OSM (nouveau nom)', 'le nom suit l''extrait');
select is(
  (select status::text from public.osm_places where osm_ref = 'w77'),
  'draft', 'le brouillon posé par Ops est conservé');
select is(
  (select status::text from public.osm_places where osm_ref = 'n502'),
  'validated', 'un nouveau lieu est publié directement');

insert into private.osm_places_staging values
  ('n501', 'Pharmacie Séparée OSM', 'pharmacy', 6, 9.4021, 0.3521),
  ('w77',  'Gare Séparée OSM (nouveau nom)', 'building', 7, 9.403, 0.353);
select is(
  (private.apply_osm_places_staging() ->> 'retired')::int, 1,
  'un lieu absent du nouvel extrait est désactivé');
select is(
  (select status::text from public.landmarks where name = 'Marché Nouveau OSM'),
  'rejected', 'un lieu désactivé reste lisible mais n''est plus validé');

insert into private.osm_places_staging values
  ('n501', 'Pharmacie Séparée OSM', 'pharmacy', 6, 9.4021, 0.3521);
update public.osm_places set active = true where osm_ref in ('w77', 'n502');
select throws_ok(
  $$select private.apply_osm_places_staging(0.9)$$,
  '22023', null, 'un extrait tronqué est refusé');
truncate private.osm_places_staging;

-- ---- Usage côté passager ----------------------------------------------------
set local role authenticated;
set local request.jwt.claims to '{"sub":"eeee1111-eeee-1111-eeee-111111111111","role":"authenticated"}';

select is(
  (select count(*) from public.search_landmarks('séparé'))::int, 2,
  'la recherche couvre les deux bases (lieu en brouillon exclu)');
select is(
  (select count(*) from public.landmarks where name like 'Gare Séparée%')::int, 0,
  'la vue respecte la RLS : le brouillon OSM est masqué au passager');
select is(
  (select name from public.landmarks where id = 'b2222222-0000-0000-0000-000000000002'),
  'Pharmacie Séparée OSM', 'un lieu OSM se lit par son identifiant (fiche, historique)');

reset role;
insert into public.saved_places (user_id, label, geom, landmark_id)
select p.id, 'Pharmacie', extensions.ST_SetSRID(extensions.ST_MakePoint(9.402, 0.352),4326),
       'b2222222-0000-0000-0000-000000000002'
  from public.profiles p where p.id = 'eeee1111-eeee-1111-eeee-111111111111';
select is(
  (select count(*) from public.saved_places where landmark_id = 'b2222222-0000-0000-0000-000000000002')::int,
  1, 'un favori peut référencer un lieu OSM');
select throws_ok(
  $$insert into public.saved_places (user_id, label, geom, landmark_id)
    values ('eeee1111-eeee-1111-eeee-111111111111', 'X',
      extensions.ST_SetSRID(extensions.ST_MakePoint(9.4, 0.35),4326), gen_random_uuid())$$,
  '23503', null, 'une référence inconnue est refusée');

select * from finish();
rollback;
