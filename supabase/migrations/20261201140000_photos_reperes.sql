-- Photos des repères proposés (1er décembre 2026, plan « Expérience admin
-- pour la prochaine alpha », axe 2 ; décision du porteur : photo visible des
-- admins seuls jusqu'à validation).
--
-- Parcours :
--   1. le proposant (client ou chauffeur) dépose la photo dans le bucket
--      PRIVÉ `landmark-proposals`, sous son propre dossier `<uid>/…`, puis
--      appelle propose_landmark(…, p_photo => '<uid>/…') ;
--   2. un admin la voit dans la console par une URL signée ;
--   3. avant de valider, la console copie la photo dans le bucket public
--      `landmarks` sous `proposals/<id proposition>/<fichier>` (copie côté
--      serveur Storage, sans téléchargement) ; validate_landmark_proposal
--      refuse la validation tant que cette copie manque, puis renseigne
--      `teko_landmarks.photo_url` avec ce chemin public.
-- Une proposition rejetée garde sa photo privée (jamais publiée).
--
-- Bâti sur la séparation OSM/Teko (20261201090000) : la photo n'existe que
-- pour les repères Teko, jamais pour les lieux OSM.

-- 1. Bucket privé des photos proposées (5 Mo, images seulement).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('landmark-proposals', 'landmark-proposals', false, 5242880,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "landmark_proposal_photos_insert_own"
  on storage.objects for insert to authenticated
  with check ( bucket_id = 'landmark-proposals'
               and (storage.foldername(name))[1] = auth.uid()::text );
create policy "landmark_proposal_photos_read_own_or_admin"
  on storage.objects for select to authenticated
  using ( bucket_id = 'landmark-proposals'
          and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin()) );

-- 2. Le bucket public n'accepte plus de dépôt direct des utilisateurs :
--    seule la copie d'une photo validée y entre, par un admin carto.
drop policy if exists "landmarks_photos_insert_own" on storage.objects;
create policy "landmarks_photos_insert_carto"
  on storage.objects for insert to authenticated
  with check ( bucket_id = 'landmarks'
               and (storage.foldername(name))[1] = 'proposals'
               and public.is_admin()
               and (public.has_admin_role('carto') or public.is_superadmin()) );

-- 3. Chemin de la photo privée sur la proposition. `photo_url` (ancien champ
--    libre, jamais alimenté par les apps) reste pour l'historique.
alter table public.landmark_proposals add column photo_path text;
comment on column public.landmark_proposals.photo_path is
  'Photo du proposant dans le bucket privé landmark-proposals (<uid>/<fichier>). Publiée seulement à la validation.';
comment on column public.teko_landmarks.photo_url is
  'Chemin de la photo publiée dans le bucket public landmarks (proposals/<id proposition>/<fichier>).';

-- Chemin public attendu pour la photo d'une proposition.
create function public.landmark_public_photo_path(p_proposal uuid, p_photo_path text)
returns text
language sql immutable set search_path = public
as $$
  select case when p_photo_path is null then null
    else 'proposals/' || p_proposal || '/' || regexp_replace(p_photo_path, '^.*/', '') end;
$$;
grant execute on function public.landmark_public_photo_path(uuid, text) to authenticated;

-- 4. Proposition : la photo doit être un fichier déjà déposé par l'appelant.
create or replace function public.propose_landmark(
  p_name text, p_category public.landmark_category, p_point extensions.geometry,
  p_aliases text[] default '{}', p_photo text default null
) returns public.landmark_proposals
language plpgsql security definer set search_path = public
as $$
declare v_uid uuid := auth.uid(); v_role public.user_role; v_row public.landmark_proposals;
begin
  if v_uid is null then raise exception 'Authentification requise' using errcode = '42501'; end if;
  if p_photo is not null and not (
       (storage.foldername(p_photo))[1] = v_uid::text
       and exists (select 1 from storage.objects
                    where bucket_id = 'landmark-proposals' and name = p_photo)) then
    raise exception 'Photo de repère introuvable' using errcode = '22023';
  end if;
  select role into v_role from public.profiles where id = v_uid;
  insert into public.landmark_proposals (name, category, geom, aliases, photo_path, proposed_by, role, status)
  values (p_name, p_category, p_point, p_aliases, p_photo, v_uid, v_role, 'proposed')
  returning * into v_row;
  return v_row;
end;
$$;

-- 5. Validation : reprise de la version du 1er décembre (20261201090000),
--    avec la photo publiée exigée quand la proposition en porte une.
create or replace function public.validate_landmark_proposal(p_proposal uuid, p_accept boolean)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare v_prop public.landmark_proposals; v_id uuid;
  v_src public.geo_source;
  v_photo text;
begin
  if not (public.is_admin() and (public.has_admin_role('carto') or public.is_superadmin())) then
    raise exception 'Réservé aux admins carto' using errcode = '42501';
  end if;
  select * into v_prop from public.landmark_proposals where id = p_proposal for update;
  if not found then raise exception 'Proposition introuvable'; end if;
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

  v_photo := public.landmark_public_photo_path(p_proposal, v_prop.photo_path);
  if v_photo is not null and not exists (
       select 1 from storage.objects where bucket_id = 'landmarks' and name = v_photo) then
    raise exception 'Photo du repère non publiée' using errcode = '22023';
  end if;

  v_src := coalesce(v_prop.role::text, 'client')::public.geo_source;
  insert into public.teko_landmarks (name, aliases, category, geom, photo_url, source, status, created_by, validated_by)
  values (v_prop.name, v_prop.aliases, v_prop.category, v_prop.geom, coalesce(v_photo, v_prop.photo_url),
          v_src, 'validated', v_prop.proposed_by, auth.uid())
  returning id into v_id;
  update public.landmark_proposals
     set status = 'merged', reviewed_by = auth.uid(), landmark_id = v_id
   where id = p_proposal;
  insert into public.audit_log (actor, action, entity, entity_id, after)
  values (auth.uid(), 'landmark_validated', 'landmark', v_id::text,
          jsonb_build_object('proposal_id', p_proposal, 'name', v_prop.name, 'photo', v_photo));
  if v_prop.proposed_by is not null then
    perform public.enqueue_notification(v_prop.proposed_by, 'landmark_accepted',
      jsonb_build_object('proposal_id', p_proposal, 'landmark_id', v_id, 'name', v_prop.name));
  end if;
  return v_id;
end;
$$;

notify pgrst, 'reload schema';
