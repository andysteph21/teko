-- Détection de routes depuis les traces chauffeurs (1er décembre 2026) :
-- infra/pipeline/road-detect produit des couloirs hors réseau (passages,
-- chauffeurs distincts, fenêtre) dans private.road_detect_staging, puis
-- private.apply_road_detection() met road_proposals à jour. L'état
-- (suggestion / en attente de validation) suit par trigger.
--
-- Règles : une proposition rejetée ou déjà intégrée n'est jamais reproposée ;
-- un couloir déjà couvert par un segment validé (y compris depuis la
-- dernière reconstruction du graphe) est ignoré ; les compteurs sont
-- recalculés en absolu à chaque passage (idempotent). `derived_from` ne garde
-- que la source et le nombre de traces : il est recopié dans les attributs
-- du segment à la validation, les identifiants de traces restent internes.

create table private.road_detect_staging (
  wkt              text not null,
  support_count    integer not null,
  distinct_drivers integer not null,
  window_start     timestamptz,
  window_end       timestamptz,
  trace_ids        jsonb not null default '[]'
);

-- Distance de Hausdorff approchée en mètres (degrés × 111,32 km, Libreville
-- est sur l'équateur : l'erreur reste faible pour comparer à 25-30 m).
create function private.hausdorff_m(a extensions.geometry, b extensions.geometry)
returns double precision language sql immutable
as $$ select extensions.st_hausdorffdistance(a, b) * 111320 $$;

create function private.apply_road_detection()
returns integer
language plpgsql security definer set search_path = public
as $$
declare
  r       private.road_detect_staging;
  g       extensions.geometry;
  v_near  public.road_proposals;
  v_seen  uuid[] := '{}';
  v_id    uuid;
  touched integer := 0;
begin
  for r in select * from private.road_detect_staging loop
    g := extensions.st_setsrid(extensions.st_geomfromewkt(r.wkt), 4326);
    continue when exists (
      select 1 from public.road_segments s
       where s.status = 'validated'
         and extensions.st_dwithin(s.geom, g, 0.0003)
         and private.hausdorff_m(g, s.geom) < 25);
    select * into v_near from public.road_proposals p
     where extensions.st_dwithin(p.geom, g, 0.0003) and private.hausdorff_m(g, p.geom) < 30
     order by (p.status = 'proposed') desc, p.created_at desc
     limit 1;
    if found then
      continue when v_near.status <> 'proposed';
      update public.road_proposals
         set support_count = r.support_count,
             distinct_drivers = r.distinct_drivers,
             window_start = r.window_start,
             window_end = r.window_end,
             derived_from = jsonb_build_object('source', 'gps_traces', 'trace_count', jsonb_array_length(r.trace_ids))
       where id = v_near.id;
      v_id := v_near.id;
    else
      insert into public.road_proposals
        (geom, support_count, distinct_drivers, window_start, window_end, derived_from)
      values (g, r.support_count, r.distinct_drivers, r.window_start, r.window_end,
              jsonb_build_object('source', 'gps_traces', 'trace_count', jsonb_array_length(r.trace_ids)))
      returning id into v_id;
    end if;
    v_seen := v_seen || v_id;
    touched := touched + 1;
  end loop;
  -- Couloirs issus des traces que cette exécution n'a plus vus : leurs
  -- traces sont sorties de la fenêtre, les compteurs retombent à zéro et
  -- la proposition redevient une suggestion (trigger d'état).
  update public.road_proposals
     set support_count = 0, distinct_drivers = 0
   where status = 'proposed'
     and derived_from->>'source' = 'gps_traces'
     and not (id = any(v_seen))
     and (support_count > 0 or distinct_drivers > 0);
  return touched;
end;
$$;
revoke all on function private.apply_road_detection() from public, anon, authenticated;
