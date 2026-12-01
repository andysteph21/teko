-- Repère de référence (décision du 1er décembre 2026) : le repère choisi sert
-- surtout à indiquer le point exact, qui peut se trouver à côté. Le départ et
-- l'arrivée du devis restent la vérité ; un repère de départ ou d'arrivée est
-- accepté jusqu'à 1 km de ce point (au-delà, ce n'est plus un repère utile).
-- Le point de rencontre, lui, reste exactement le repère (contrôle inchangé).

do $$
declare definition text; updated text;
begin
  definition := pg_get_functiondef('private.request_quoted_ride(uuid,text,text,uuid,uuid,uuid)'::regprocedure);
  updated := replace(replace(definition,
    $old$st_dwithin(geom::geography,q.origin_geom::geography,0.1)) then
    raise exception 'Repère de départ différent du devis'$old$,
    $new$st_dwithin(geom::geography,q.origin_geom::geography,1000)) then
    raise exception 'Repère de départ trop loin du point choisi'$new$),
    $old$st_dwithin(geom::geography,q.dest_geom::geography,0.1)) then
    raise exception 'Repère de destination différent du devis'$old$,
    $new$st_dwithin(geom::geography,q.dest_geom::geography,1000)) then
    raise exception 'Repère de destination trop loin du point choisi'$new$);
  if position('Repère de départ trop loin' in updated) = 0
    or position('Repère de destination trop loin' in updated) = 0 then
    raise exception 'Tolérance du repère de référence non appliquée';
  end if;
  execute updated;
end;
$$;
