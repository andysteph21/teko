-- Traces GPS des chauffeurs pour la détection de routes (1er décembre 2026,
-- plan « Expérience admin pour la prochaine alpha », axe 2).
--
-- Rien ne change dans l'app chauffeur : les positions de course sont déjà
-- envoyées dans `ride_locations` (purgées à 7 jours). Pour une course
-- TERMINÉE d'un chauffeur qui a donné son accord (`drivers.gps_consent`,
-- écran Paramètres → carte collaborative), un job assemble ces positions en
-- une trace (`gps_traces`, LineString ordonnée) avant leur purge. La trace
-- est gardée 90 jours (`app_config.gps_trace_retention_days`), puis seuls
-- les tronçons agrégés (`road_proposals`) restent. Données internes, jamais
-- publiées (cf. infra/tiles/martin/LICENCE-DONNEES.md).

create unique index gps_traces_ride_key on public.gps_traces (ride_id) where ride_id is not null;

insert into public.app_config (key, value, description)
values ('gps_trace_retention_days', '90'::jsonb,
        'Durée de conservation des traces GPS chauffeurs (jours) avant suppression.')
on conflict (key) do nothing;

create function public.harvest_gps_traces()
returns integer
language plpgsql security definer set search_path = public
as $$
declare added integer;
begin
  insert into public.gps_traces (driver_id, ride_id, points, consented, created_at)
  select r.driver_id, r.id,
         extensions.st_makeline(l.geom order by l.recorded_at),
         true, max(l.recorded_at)
    from public.rides r
    join public.drivers d on d.id = r.driver_id and d.gps_consent
    join public.ride_locations l on l.ride_id = r.id
   where r.status = 'completed'
     and r.completed_at > now() - interval '7 days'
     and not exists (select 1 from public.gps_traces t where t.ride_id = r.id)
   group by r.driver_id, r.id
  having count(*) >= 2
  on conflict do nothing;
  get diagnostics added = row_count;
  return added;
end;
$$;
revoke all on function public.harvest_gps_traces() from public, anon, authenticated;
grant execute on function public.harvest_gps_traces() to service_role;

create function public.purge_gps_traces()
returns integer
language plpgsql security definer set search_path = public
as $$
declare
  removed integer;
  v_days integer := coalesce(
    (select (value #>> '{}')::integer from public.app_config where key = 'gps_trace_retention_days'), 90);
begin
  delete from public.gps_traces where created_at <= now() - make_interval(days => v_days);
  get diagnostics removed = row_count;
  return removed;
end;
$$;
revoke all on function public.purge_gps_traces() from public, anon, authenticated;
grant execute on function public.purge_gps_traces() to service_role;

-- Toutes les 30 min : bien avant la purge des positions à 7 jours.
select cron.schedule('teko-harvest-gps-traces', '*/30 * * * *', $$select public.harvest_gps_traces();$$);
select cron.schedule('teko-purge-gps-traces', '45 2 * * *', $$select public.purge_gps_traces();$$);
