-- Tracé de route par un admin en voiture (1er décembre 2026) : depuis la
-- console ouverte sur téléphone, l'admin enregistre sa position pendant le
-- trajet puis envoie le tracé. Une route parcourue par un admin est validée
-- d'office (décision d'Andy, plan « Expérience admin pour la prochaine alpha »).
--
-- Provenance 'teko' : tracé original, jamais copié d'OSM (cf. 0020 provenance
-- et infra/tiles/martin/LICENCE-DONNEES.md).

create function public.record_admin_road(
  p_geom text,
  p_name text default null,
  p_meta jsonb default '{}'::jsonb
)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_geom   extensions.geometry;
  v_len    double precision;
  v_name   text := nullif(trim(coalesce(p_name, '')), '');
  v_seg    uuid;
begin
  if not (public.is_admin() and (public.has_admin_role('carto') or public.is_superadmin())) then
    raise exception 'Réservé aux admins carto' using errcode = '42501';
  end if;
  begin
    v_geom := extensions.st_setsrid(extensions.st_geomfromewkt(p_geom), 4326);
  exception when others then
    raise exception 'Tracé illisible' using errcode = '22023';
  end;
  if extensions.geometrytype(v_geom) <> 'LINESTRING' or extensions.st_npoints(v_geom) < 2 then
    raise exception 'Le tracé doit compter au moins deux points' using errcode = '22023';
  end if;
  -- Emprise du Gabon : protège d'un GPS fantaisiste ou d'un essai hors pays.
  if not extensions.st_within(v_geom, extensions.st_makeenvelope(8.5, -4.2, 14.7, 2.4, 4326)) then
    raise exception 'Le tracé sort du Gabon' using errcode = '22023';
  end if;
  v_len := extensions.st_length(v_geom::extensions.geography);
  if v_len < 20 or v_len > 50000 then
    raise exception 'Longueur de tracé hors limites (20 m à 50 km)' using errcode = '22023';
  end if;
  if v_name is not null and length(v_name) > 120 then
    raise exception 'Nom trop long' using errcode = '22023';
  end if;

  insert into public.road_segments (geom, source, status, provenance, attributes, created_by, validated_by)
  values (v_geom, 'admin', 'validated', 'teko',
          jsonb_strip_nulls(jsonb_build_object(
            'name', v_name,
            'recorded_by_admin', true,
            'length_m', round(v_len::numeric),
            'points', extensions.st_npoints(v_geom),
            'accuracy_m', p_meta->'accuracy_m',
            'started_at', p_meta->'started_at',
            'ended_at', p_meta->'ended_at')),
          auth.uid(), auth.uid())
  returning id into v_seg;

  insert into public.audit_log (actor, action, entity, entity_id, after)
  values (auth.uid(), 'road_recorded', 'road_segment', v_seg::text,
          jsonb_build_object('length_m', round(v_len::numeric), 'name', v_name));
  return v_seg;
end;
$$;
revoke all on function public.record_admin_road(text, text, jsonb) from public, anon;
grant execute on function public.record_admin_road(text, text, jsonb) to authenticated;

notify pgrst, 'reload schema';
