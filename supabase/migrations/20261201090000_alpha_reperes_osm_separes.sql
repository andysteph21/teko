-- ============================================================================
-- Teko — Repères OpenStreetMap séparés des repères Teko (1er décembre 2026)
--
-- Décision du porteur (1er décembre) : les lieux importés d'OpenStreetMap
-- (ODbL) ne doivent plus être mélangés aux repères créés par la communauté
-- Teko. Deux bases distinctes :
--   * public.teko_landmarks : repères Teko (propositions validées, saillance,
--     alias, usage, photos) — base propre à Teko ;
--   * public.osm_places      : lieux nommés d'OSM, rafraîchis
--     automatiquement depuis l'extrait Geofabrik — base ODbL, aucune donnée
--     comportementale Teko n'y est écrite.
-- Aucune logique ne « bouche les trous » de l'une avec l'autre : chaque base
-- reste complète et indépendante (base collective au sens de l'ODbL).
--
-- Compatibilité : `public.landmarks` devient une VUE en lecture qui présente
-- les deux bases avec les colonnes de l'ancienne table. Les APK installés,
-- les RPC existantes (search/nearest/suggest/offer_details…) et la source
-- Martin `landmarks` continuent de fonctionner sans changement. Les écritures
-- sur la vue sont redirigées vers la bonne table (triggers INSTEAD OF).
-- Les identifiants des lieux OSM existants sont conservés : les courses,
-- arrêts et favoris qui les référencent restent valides.
-- ============================================================================

-- 1. La table historique devient la base Teko.
alter table public.landmarks rename to teko_landmarks;
alter index public.landmarks_pkey rename to teko_landmarks_pkey;
alter index public.landmarks_geom_gix rename to teko_landmarks_geom_gix;
alter index public.landmarks_status_idx rename to teko_landmarks_status_idx;
alter index public.landmarks_zone_idx rename to teko_landmarks_zone_idx;

comment on table public.teko_landmarks is
  'Repères créés par la communauté Teko (propositions validées, saisie admin). Base propre à Teko, jamais fusionnée avec OSM.';

-- 2. Base ODbL des lieux OSM.
create table public.osm_places (
  id            uuid primary key default gen_random_uuid(),
  -- Référence OSM stable : n123 (nœud), w456 (chemin) ou r789 (relation). Les lieux importés
  -- avant cette migration portent « legacy:<uuid> » jusqu'à la première
  -- synchronisation, qui les rattache à leur objet OSM (même nom, < 150 m).
  osm_ref       text not null unique,
  name          text not null,
  category      public.landmark_category not null default 'other',
  geom          extensions.geometry(Point, 4326) not null,
  -- Poids de base déduit de la catégorie OSM (aucun signal d'usage Teko).
  salience      numeric(6,3) not null default 0,
  -- Modération Ops : un lieu repassé en brouillon le reste après synchro.
  status        public.geo_status not null default 'validated',
  -- Faux quand l'objet a disparu du dernier extrait (gardé pour l'historique).
  active        boolean not null default true,
  first_seen_at timestamptz not null default now(),
  last_seen_at  timestamptz not null default now(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint osm_places_ref_format check (osm_ref ~ '^([nwr][0-9]+|legacy:[0-9a-f-]{36})$')
);
create index osm_places_geom_gix on public.osm_places using gist (geom);
create index osm_places_status_idx on public.osm_places (status) where active;
create trigger osm_places_set_updated_at before update on public.osm_places
  for each row execute function public.set_updated_at();

comment on table public.osm_places is
  'Lieux nommés issus d''OpenStreetMap (© contributeurs OpenStreetMap, ODbL 1.0). Rafraîchis par infra/pipeline/osm-places. Base distincte des repères Teko.';

alter table public.osm_places enable row level security;
create policy "osm_places_read_validated_or_admin" on public.osm_places for select
  using (status = 'validated' or public.is_admin());
create policy "osm_places_write_admin" on public.osm_places for all
  using (public.is_admin()) with check (public.is_admin());
revoke all on public.osm_places from anon;
grant select on public.osm_places to authenticated;
grant all on public.osm_places to service_role;

-- 3. Les lieux OSM déjà importés quittent la base Teko, identifiants conservés.
--    Sont concernés l'import du 11 novembre (provenance « osm ») et les deux
--    lieux du correctif terrain-landmarks.sql (source « osm », position
--    reprise d'OSM).
insert into public.osm_places (id, osm_ref, name, category, geom, salience, status,
  first_seen_at, last_seen_at, created_at)
select id, 'legacy:' || id, name, category, geom, salience, status,
       created_at, created_at, created_at
  from public.teko_landmarks
 where provenance = 'osm' or source = 'osm';

update public.landmark_proposals p set landmark_id = null
 where landmark_id in (select id from public.osm_places);

-- 4. Les références (courses, arrêts, favoris) pointent vers l'une ou l'autre
--    base : la clé étrangère unique est remplacée par un contrôle commun.
alter table public.rides drop constraint rides_origin_landmark_id_fkey;
alter table public.rides drop constraint rides_dest_landmark_id_fkey;
alter table public.rides drop constraint rides_meeting_landmark_id_fkey;
alter table public.saved_places drop constraint saved_places_landmark_id_fkey;
alter table public.ride_stops drop constraint ride_stops_landmark_id_fkey;
alter table public.ride_route_changes drop constraint ride_route_changes_dest_landmark_id_fkey;

delete from public.teko_landmarks where provenance = 'osm' or source = 'osm';
alter table public.teko_landmarks
  add constraint teko_landmarks_not_osm check (provenance <> 'osm' and source <> 'osm');

create function private.place_exists(p_id uuid) returns boolean
language sql stable security definer set search_path = public
as $$
  select p_id is null
      or exists (select 1 from public.teko_landmarks where id = p_id)
      or exists (select 1 from public.osm_places where id = p_id);
$$;
revoke all on function private.place_exists(uuid) from public, anon, authenticated;

create function private.check_place_refs() returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  col text;
  val uuid;
begin
  foreach col in array tg_argv loop
    val := (to_jsonb(new) ->> col)::uuid;
    if not private.place_exists(val) then
      raise exception 'Repère introuvable' using errcode = '23503';
    end if;
  end loop;
  return new;
end;
$$;

create trigger rides_place_refs before insert or update of
  origin_landmark_id, dest_landmark_id, meeting_landmark_id on public.rides
  for each row execute function private.check_place_refs(
    'origin_landmark_id', 'dest_landmark_id', 'meeting_landmark_id');
create trigger saved_places_place_refs before insert or update of landmark_id
  on public.saved_places
  for each row execute function private.check_place_refs('landmark_id');
create trigger ride_stops_place_refs before insert or update of landmark_id
  on public.ride_stops
  for each row execute function private.check_place_refs('landmark_id');
create trigger ride_route_changes_place_refs before insert or update of dest_landmark_id
  on public.ride_route_changes
  for each row execute function private.check_place_refs('dest_landmark_id');

-- Suppression d'un repère : les références sont effacées (comportement
-- « on delete set null » des anciennes clés). Les lieux OSM ne sont jamais
-- supprimés par la synchronisation (désactivés), seulement par un admin.
create function private.clear_place_refs() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  update public.rides set origin_landmark_id = null where origin_landmark_id = old.id;
  update public.rides set dest_landmark_id = null where dest_landmark_id = old.id;
  update public.rides set meeting_landmark_id = null where meeting_landmark_id = old.id;
  update public.saved_places set landmark_id = null where landmark_id = old.id;
  update public.ride_stops set landmark_id = null where landmark_id = old.id;
  update public.ride_route_changes set dest_landmark_id = null where dest_landmark_id = old.id;
  return old;
end;
$$;
create trigger teko_landmarks_clear_refs after delete on public.teko_landmarks
  for each row execute function private.clear_place_refs();
create trigger osm_places_clear_refs after delete on public.osm_places
  for each row execute function private.clear_place_refs();

-- 5. Vue de compatibilité : mêmes colonnes, même ordre que l'ancienne table.
--    Un lieu OSM disparu de l'extrait reste lisible (historique des courses)
--    mais n'est plus « validé » : recherche, proximité et devis l'ignorent.
create view public.landmarks with (security_invoker = true) as
  select id, name, aliases, category, geom, photo_url, zone_id, salience,
         usage_count, source, status, created_by, validated_by, created_at,
         updated_at, provenance
    from public.teko_landmarks
  union all
  select id, name, '{}'::text[], category, geom, null::text, null::uuid, salience,
         0, 'osm'::public.geo_source,
         case when active then status else 'rejected'::public.geo_status end,
         null::uuid, null::uuid, created_at, updated_at, 'osm'::public.geo_provenance
    from public.osm_places;

comment on view public.landmarks is
  'Lecture combinée des repères Teko (teko_landmarks) et des lieux OSM (osm_places, ODbL). Vue de compatibilité : écrire dans les tables sources.';

revoke all on public.landmarks from anon;
grant select, insert, update, delete on public.landmarks to authenticated;
grant all on public.landmarks to service_role;

-- Écritures héritées (seed, tests, SQL d'exploitation) redirigées.
create function private.landmarks_view_write() returns trigger
language plpgsql set search_path = public
as $$
declare
  is_osm boolean;
begin
  if tg_op = 'INSERT' then
    if new.provenance = 'osm' or new.source = 'osm' then
      raise exception 'Les lieux OSM s''écrivent dans osm_places' using errcode = '22023';
    end if;
    insert into public.teko_landmarks (id, name, aliases, category, geom, photo_url,
      zone_id, salience, usage_count, source, status, created_by, validated_by, provenance)
    values (coalesce(new.id, gen_random_uuid()), new.name, coalesce(new.aliases, '{}'),
      coalesce(new.category, 'other'), new.geom, new.photo_url, new.zone_id,
      coalesce(new.salience, 0), coalesce(new.usage_count, 0), coalesce(new.source, 'admin'),
      coalesce(new.status, 'proposed'), new.created_by, new.validated_by,
      coalesce(new.provenance, 'teko'))
    returning * into new;
    return new;
  end if;
  is_osm := exists (select 1 from public.osm_places where id = old.id);
  if tg_op = 'DELETE' then
    delete from public.teko_landmarks where id = old.id;
    delete from public.osm_places where id = old.id;
    return old;
  end if;
  if is_osm then
    -- Seul le statut de modération d'un lieu OSM est modifiable ici.
    update public.osm_places set status = new.status where id = old.id;
  else
    update public.teko_landmarks set name = new.name, aliases = new.aliases,
      category = new.category, geom = new.geom, photo_url = new.photo_url,
      zone_id = new.zone_id, salience = new.salience, usage_count = new.usage_count,
      status = new.status, validated_by = new.validated_by
     where id = old.id;
  end if;
  return new;
end;
$$;
create trigger landmarks_view_write instead of insert or update or delete
  on public.landmarks for each row execute function private.landmarks_view_write();

-- 6. Fonctions qui écrivent : ciblent directement la base Teko.
create or replace function public.bump_landmark_usage(p_landmark uuid)
returns void
language sql security definer set search_path = public
as $$
  -- Les signaux d'usage restent internes à Teko : un lieu OSM n'est pas modifié.
  update public.teko_landmarks
     set usage_count = usage_count + 1,
         salience = salience + 0.1
   where id = p_landmark and status = 'validated';
$$;

create or replace function public.validate_landmark_proposal(p_proposal uuid, p_accept boolean)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare v_prop public.landmark_proposals; v_id uuid;
  v_src public.geo_source;
begin
  if not (public.is_admin() and (public.has_admin_role('carto') or public.is_superadmin())) then
    raise exception 'Réservé aux admins carto';
  end if;
  select * into v_prop from public.landmark_proposals where id = p_proposal for update;
  if v_prop is null then raise exception 'Proposition introuvable'; end if;
  if v_prop.status <> 'proposed' then raise exception 'Proposition déjà traitée (%)', v_prop.status; end if;

  if not p_accept then
    update public.landmark_proposals set status = 'rejected', reviewed_by = auth.uid() where id = p_proposal;
    insert into public.audit_log (actor, action, entity, entity_id, after)
    values (auth.uid(), 'landmark_rejected', 'landmark_proposal', p_proposal::text,
            jsonb_build_object('name', v_prop.name));
    if v_prop.proposed_by is not null then
      perform public.enqueue_notification(v_prop.proposed_by, 'landmark_rejected',
        jsonb_build_object('proposal_id', p_proposal, 'name', v_prop.name));
    end if;
    return null;
  end if;

  v_src := coalesce(v_prop.role::text, 'client')::public.geo_source;
  insert into public.teko_landmarks (name, aliases, category, geom, photo_url, source, status, created_by, validated_by)
  values (v_prop.name, v_prop.aliases, v_prop.category, v_prop.geom, v_prop.photo_url,
          v_src, 'validated', v_prop.proposed_by, auth.uid())
  returning id into v_id;
  update public.landmark_proposals
     set status = 'merged', reviewed_by = auth.uid(), landmark_id = v_id
   where id = p_proposal;
  insert into public.audit_log (actor, action, entity, entity_id, after)
  values (auth.uid(), 'landmark_validated', 'landmark', v_id::text,
          jsonb_build_object('proposal_id', p_proposal, 'name', v_prop.name));
  if v_prop.proposed_by is not null then
    perform public.enqueue_notification(v_prop.proposed_by, 'landmark_accepted',
      jsonb_build_object('proposal_id', p_proposal, 'landmark_id', v_id, 'name', v_prop.name));
  end if;
  return v_id;
end;
$$;

-- 7. Synchronisation depuis l'extrait OSM (infra/pipeline/osm-places).
--    Le script charge l'extrait dans private.osm_places_staging puis appelle
--    private.apply_osm_places_staging(), en une transaction :
--      * mise à jour par osm_ref (nom, catégorie, position, poids) ;
--      * rattachement des lieux « legacy: » (même nom, < 150 m) ;
--      * ajout des nouveaux lieux, publiés directement (décision du
--        11 novembre) ;
--      * désactivation des lieux absents de l'extrait ;
--      * le statut choisi par Ops (brouillon, rejet) n'est jamais écrasé.
--    Garde-fou : refus si l'extrait contient moins de la moitié des lieux
--    actifs (extrait tronqué ou classification cassée).
create table private.osm_places_staging (
  osm_ref  text primary key check (osm_ref ~ '^[nwr][0-9]+$'),
  name     text not null check (length(name) between 3 and 80),
  category public.landmark_category not null,
  salience numeric(6,3) not null,
  lon      double precision not null check (lon between -180 and 180),
  lat      double precision not null check (lat between -90 and 90)
);
revoke all on private.osm_places_staging from public, anon, authenticated;

create function private.apply_osm_places_staging(p_min_ratio numeric default 0.5)
returns jsonb
language plpgsql security definer set search_path = public, extensions
as $$
declare
  v_run timestamptz := clock_timestamp();
  v_staged int;
  v_active int;
  v_adopted int;
  v_updated int;
  v_inserted int;
  v_retired int;
begin
  select count(*) into v_staged from private.osm_places_staging;
  select count(*) into v_active from public.osm_places where active;
  if v_staged = 0 or v_staged < floor(v_active * p_min_ratio) then
    raise exception 'Extrait OSM suspect : % lieux pour % actifs', v_staged, v_active
      using errcode = '22023';
  end if;

  -- Rattachement des imports d'avant la séparation à leur objet OSM.
  with candidates as (
    select distinct on (p.id) p.id, s.osm_ref
      from public.osm_places p
      join private.osm_places_staging s
        on lower(s.name) = lower(p.name)
       and ST_DWithin(p.geom::geography,
             ST_SetSRID(ST_MakePoint(s.lon, s.lat), 4326)::geography, 150)
     where p.osm_ref like 'legacy:%'
       and not exists (select 1 from public.osm_places o where o.osm_ref = s.osm_ref)
     order by p.id, ST_Distance(p.geom::geography,
             ST_SetSRID(ST_MakePoint(s.lon, s.lat), 4326)::geography)
  ), unique_refs as (
    select distinct on (osm_ref) id, osm_ref from candidates order by osm_ref, id
  )
  update public.osm_places p set osm_ref = u.osm_ref
    from unique_refs u where p.id = u.id;
  get diagnostics v_adopted = row_count;

  update public.osm_places p
     set name = s.name, category = s.category, salience = s.salience,
         geom = ST_SetSRID(ST_MakePoint(s.lon, s.lat), 4326),
         active = true, last_seen_at = v_run
    from private.osm_places_staging s
   where s.osm_ref = p.osm_ref;
  get diagnostics v_updated = row_count;

  insert into public.osm_places (osm_ref, name, category, geom, salience,
    first_seen_at, last_seen_at)
  select s.osm_ref, s.name, s.category, ST_SetSRID(ST_MakePoint(s.lon, s.lat), 4326),
         s.salience, v_run, v_run
    from private.osm_places_staging s
   where not exists (select 1 from public.osm_places p where p.osm_ref = s.osm_ref);
  get diagnostics v_inserted = row_count;

  update public.osm_places set active = false
   where active and last_seen_at < v_run;
  get diagnostics v_retired = row_count;

  truncate private.osm_places_staging;
  return jsonb_build_object('staged', v_staged, 'adopted', v_adopted,
    'updated', v_updated - v_adopted, 'inserted', v_inserted, 'retired', v_retired);
end;
$$;
revoke all on function private.apply_osm_places_staging(numeric) from public, anon, authenticated;

-- 8. Tuiles Martin : le rôle lecture seule (infra/tiles/martin/
--    setup-martin-role.sql) lit les deux bases et la vue de compatibilité.
--    Sa politique sur teko_landmarks a suivi le renommage.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'martin_tiles') then
    grant select on public.osm_places, public.landmarks to martin_tiles;
    create policy "tiles_osm_places_validated" on public.osm_places
      for select to martin_tiles using (status = 'validated' and active);
  end if;
end $$;

-- 9. Les fonctions de lecture (search_landmarks, nearest_landmarks,
--    suggest_meeting_landmark, reverse_geocode_landmark, offer_details,
--    get_shared_trip, devis) lisent `public.landmarks` : elles voient la vue
--    combinée sans réécriture. Leur type de retour reste la ligne de
--    teko_landmarks, de colonnes identiques à la vue.

notify pgrst, 'reload schema';
