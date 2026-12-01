-- Équipe d'administration par adresse e-mail (1er décembre 2026) : chaque
-- administrateur est une personne réelle, invitée par le superadmin avec son
-- adresse et son rôle, puis connectée par code e-mail sur la page dédiée de
-- la console. Remplace les comptes partagés par rôle de la passerelle.
--
-- L'invitation est réclamée par `claim_admin_invite()`, appelée par la console
-- après la vérification du code : seule une adresse VÉRIFIÉE par Auth
-- (`email_confirmed_at`) peut la réclamer, jamais un champ de profil.

-- 1 · Invitation par adresse : le numéro devient facultatif.
alter table public.admin_invites alter column phone drop not null;
alter table public.admin_invites add column email text
  check (email is null or (email = lower(email) and email ~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'));
alter table public.admin_invites add constraint admin_invites_identity
  check (phone is not null or email is not null);
create unique index admin_invites_pending_email_key
  on public.admin_invites (email) where accepted_at is null and email is not null;

-- 2 · Inviter une adresse (superadmin seul). Ré-inviter une adresse en attente,
--     même expirée, met à jour le rôle et repart pour 7 jours.
create function public.invite_admin_email(p_email text, p_role public.admin_role)
returns public.admin_invites
language plpgsql security definer set search_path = public
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_row   public.admin_invites;
begin
  if not public.is_superadmin() then raise exception 'Réservé au superadmin' using errcode = '42501'; end if;
  if v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' or length(v_email) > 254 then
    raise exception 'Adresse e-mail invalide' using errcode = '22023';
  end if;
  if exists(select 1 from auth.users u join public.profiles p on p.id = u.id
            where lower(u.email) = v_email and u.deleted_at is null and p.role = 'admin') then
    raise exception 'Cette adresse est déjà membre de l’équipe' using errcode = '23505';
  end if;
  insert into public.admin_invites (email, admin_role, invited_by)
  values (v_email, p_role, auth.uid())
  on conflict (email) where accepted_at is null and email is not null
  do update set admin_role = excluded.admin_role,
                invited_by = excluded.invited_by,
                created_at = now(),
                expires_at = now() + interval '7 days'
  returning * into v_row;
  insert into public.audit_log (actor, action, entity, entity_id, after)
  values (auth.uid(), 'admin_invited', 'admin_invite', v_row.id::text,
          jsonb_build_object('admin_role', p_role, 'identity', 'email'));
  return v_row;
end;
$$;
revoke all on function public.invite_admin_email(text, public.admin_role) from public, anon;
grant execute on function public.invite_admin_email(text, public.admin_role) to authenticated;

-- 3 · Annuler une invitation en attente (superadmin seul).
create function public.cancel_admin_invite(p_invite uuid)
returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_superadmin() then raise exception 'Réservé au superadmin' using errcode = '42501'; end if;
  delete from public.admin_invites where id = p_invite and accepted_at is null;
  if not found then raise exception 'Invitation introuvable ou déjà acceptée' using errcode = 'P0002'; end if;
  insert into public.audit_log (actor, action, entity, entity_id)
  values (auth.uid(), 'admin_invite_cancelled', 'admin_invite', p_invite::text);
end;
$$;
revoke all on function public.cancel_admin_invite(uuid) from public, anon;
grant execute on function public.cancel_admin_invite(uuid) to authenticated;

-- 4 · Réclamer son invitation après vérification du code. Renvoie le rôle
--     d'administration obtenu, ou null sans invitation valable. Un compte
--     chauffeur n'est jamais converti : il garde son dossier et ses soldes.
create function public.claim_admin_invite()
returns public.admin_role
language plpgsql security definer set search_path = public
as $$
declare
  v_uid     uuid := auth.uid();
  v_email   text;
  v_role    public.user_role;
  v_current public.admin_role;
  v_invite  public.admin_invites;
begin
  if v_uid is null then raise exception 'Session requise' using errcode = '42501'; end if;
  select lower(u.email) into v_email from auth.users u
   where u.id = v_uid and u.email_confirmed_at is not null and u.deleted_at is null;
  select p.role, p.admin_role into v_role, v_current from public.profiles p where p.id = v_uid;
  if v_role = 'admin' then return v_current; end if;
  if v_email is null then return null; end if;
  select * into v_invite from public.admin_invites
   where email = v_email and accepted_at is null and expires_at > now()
   order by created_at desc limit 1;
  if not found then return null; end if;
  if v_role is distinct from 'client' then
    raise exception 'Ce compte chauffeur ne peut pas devenir administrateur' using errcode = '42501';
  end if;
  perform public.set_service_mode(true);
  update public.profiles set role = 'admin', admin_role = v_invite.admin_role where id = v_uid;
  perform public.set_service_mode(false);
  update public.admin_invites set accepted_at = now(), accepted_by = v_uid where id = v_invite.id;
  insert into public.audit_log (actor, action, entity, entity_id, after)
  values (v_invite.invited_by, 'admin_invite_claimed', 'profile', v_uid::text,
          jsonb_build_object('admin_role', v_invite.admin_role, 'identity', 'email'));
  return v_invite.admin_role;
end;
$$;
revoke all on function public.claim_admin_invite() from public, anon;
grant execute on function public.claim_admin_invite() to authenticated;

-- 5 · Retirer un membre de l'équipe (superadmin seul, jamais soi-même : il reste donc
--     toujours un superadmin). Le compte redevient passager et perd l’accès.
create function public.revoke_admin(p_user uuid)
returns void
language plpgsql security definer set search_path = public
as $$
declare v_before public.admin_role;
begin
  if not public.is_superadmin() then raise exception 'Réservé au superadmin' using errcode = '42501'; end if;
  if p_user = auth.uid() then raise exception 'Impossible de se retirer soi-même' using errcode = '42501'; end if;
  select admin_role into v_before from public.profiles where id = p_user and role = 'admin';
  if not found then raise exception 'Membre introuvable' using errcode = 'P0002'; end if;
  perform public.set_service_mode(true);
  update public.profiles set role = 'client', admin_role = null where id = p_user;
  perform public.set_service_mode(false);
  insert into public.audit_log (actor, action, entity, entity_id, before)
  values (auth.uid(), 'admin_revoked', 'profile', p_user::text,
          jsonb_build_object('admin_role', v_before));
end;
$$;
revoke all on function public.revoke_admin(uuid) from public, anon;
grant execute on function public.revoke_admin(uuid) to authenticated;

-- 6 · Garde de création de compte : une adresse d'administrateur invitée peut
--     aussi ouvrir son compte (même règle que les testeurs invités).
create or replace function public.alpha_before_user_created(event jsonb)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare address text := lower(coalesce(event->'user'->>'email', ''));
  digits text := regexp_replace(coalesce(event->'user'->>'phone', ''), '[^0-9]', '', 'g');
begin
  if exists(select 1 from public.alpha_invites i where i.is_active
    and ((address <> '' and i.email = address) or (digits <> '' and i.phone = digits))) then
    return '{}'::jsonb;
  end if;
  if exists(select 1 from public.admin_invites a
    where a.accepted_at is null and a.expires_at > now()
      and ((address <> '' and a.email = address) or (digits <> '' and a.phone = digits))) then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error', jsonb_build_object(
    'http_code', 403, 'message', 'Invitation alpha requise'));
end;
$$;
revoke all on function public.alpha_before_user_created(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.alpha_before_user_created(jsonb) to supabase_auth_admin;

notify pgrst, 'reload schema';
