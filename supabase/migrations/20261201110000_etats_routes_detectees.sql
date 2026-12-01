-- États des routes détectées depuis les traces chauffeurs (1er décembre 2026,
-- plan « Expérience admin pour la prochaine alpha ») :
--   'suggestion'          — sous les seuils : visible des admins seulement,
--                           attend d'autres passages ;
--   'pending_validation'  — seuils atteints (passages ET chauffeurs distincts,
--                           `app_config.road_detect_thresholds`) : affichée en
--                           pointillé aux chauffeurs, en attente d'un admin.
-- Le statut de revue (`status` proposed/merged/rejected) reste distinct : seul
-- un admin valide ou rejette, quel que soit l'état.

alter table public.road_proposals
  add column stage text not null default 'suggestion'
  check (stage in ('suggestion', 'pending_validation'));
create index road_proposals_stage_idx on public.road_proposals (stage) where status = 'proposed';

-- Seuils lus dans la configuration ; seuil absent = jamais atteint.
create function public.road_proposal_stage(p_passes integer, p_drivers integer)
returns text
language sql stable security definer set search_path = public
as $$
  select case
    when (c.value->>'min_passes') is not null
     and (c.value->>'min_distinct_drivers') is not null
     and p_passes >= (c.value->>'min_passes')::integer
     and p_drivers >= (c.value->>'min_distinct_drivers')::integer
    then 'pending_validation' else 'suggestion' end
  from (select (select value from public.app_config where key = 'road_detect_thresholds') as value) c;
$$;
revoke all on function public.road_proposal_stage(integer, integer) from public, anon;

create function public.road_proposals_set_stage()
returns trigger
language plpgsql set search_path = public
as $$
begin
  new.stage := public.road_proposal_stage(new.support_count, new.distinct_drivers);
  return new;
end;
$$;
create trigger road_proposals_stage
  before insert or update of support_count, distinct_drivers on public.road_proposals
  for each row execute function public.road_proposals_set_stage();

-- Un changement de seuils reclasse les propositions encore ouvertes.
create function public.road_thresholds_restage()
returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  update public.road_proposals
     set stage = public.road_proposal_stage(support_count, distinct_drivers)
   where status = 'proposed';
  return null;
end;
$$;
create trigger app_config_road_thresholds_restage
  after insert or update of value on public.app_config
  for each row when (new.key = 'road_detect_thresholds')
  execute function public.road_thresholds_restage();

-- Les chauffeurs voient les routes en attente de validation (pointillé
-- « à confirmer ») : tracé seul, jamais les suggestions ni les compteurs
-- (données internes, cf. infra/tiles/martin/LICENCE-DONNEES.md). Le tracé
-- d'un couloir vient de la trace d'un chauffeur : il est simplifié (~5 m)
-- et ses extrémités sont rognées de 30 m pour ne mener chez personne.
create function public.road_public_shape(g extensions.geometry)
returns extensions.geometry
language plpgsql immutable set search_path = public
as $$
declare
  v_simple extensions.geometry := extensions.st_simplifypreservetopology(g, 0.00005);
  v_len    double precision := extensions.st_length(g::extensions.geography);
begin
  if v_len <= 120 then return v_simple; end if;
  return extensions.st_linesubstring(v_simple, 30 / v_len, 1 - 30 / v_len);
end;
$$;
revoke all on function public.road_public_shape(extensions.geometry) from public, anon;

create function public.list_pending_roads()
returns table (id uuid, geom extensions.geometry)
language plpgsql stable security definer set search_path = public
as $$
begin
  if not (public.is_driver() or public.is_admin()) then
    raise exception 'Réservé aux chauffeurs' using errcode = '42501';
  end if;
  return query
    select r.id, public.road_public_shape(r.geom) from public.road_proposals r
     where r.status = 'proposed' and r.stage = 'pending_validation'
     order by r.created_at;
end;
$$;
revoke all on function public.list_pending_roads() from public, anon;
grant execute on function public.list_pending_roads() to authenticated;

-- Seuils de l'alpha (porteur, 1er décembre 2026) : 3 passages par au moins
-- 2 chauffeurs distincts sur 21 jours, faute de chauffeurs en nombre. Retour
-- aux seuils du client (10 passages, 5 chauffeurs, réponse n° 12) en bêta.
-- Garder seed.sql aligné. Le déclencheur ci-dessus reclasse les propositions.
update public.app_config
   set value = '{"min_passes":3,"min_distinct_drivers":2,"window_days":21}'::jsonb
 where key = 'road_detect_thresholds';

update public.road_proposals set stage = public.road_proposal_stage(support_count, distinct_drivers);

notify pgrst, 'reload schema';
