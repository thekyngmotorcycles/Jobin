-- CANDIDATO JQUOTE-ACT-01. No es una migración automática.
-- Aplicar en la misma transacción que los seis archivos aprobados, tras preflight.
create table private.jobin_jquote_rollout (
 singleton boolean primary key default true check (singleton),
 mode text not null check (mode in ('off','pilot','on'))
);
alter table private.jobin_jquote_rollout enable row level security;
revoke all on private.jobin_jquote_rollout from public,anon,authenticated,service_role;
insert into private.jobin_jquote_rollout(singleton,mode) values (true,'off');
create table private.jobin_jquote_pilot_accounts (
 profile_id uuid primary key references public.profiles(id) on delete cascade
);
alter table private.jobin_jquote_pilot_accounts enable row level security;
revoke all on private.jobin_jquote_pilot_accounts from public,anon,authenticated,service_role;

create function private.jobin_jquote_rollout_permits(target uuid) returns boolean
language sql stable security definer set search_path='' as $gate$
 select coalesce((select case r.mode
   when 'on' then target is not null
   when 'pilot' then exists(select 1 from private.jobin_jquote_pilot_accounts p where p.profile_id=target)
   else false end
 from private.jobin_jquote_rollout r where r.singleton),false);
$gate$;
revoke all on function private.jobin_jquote_rollout_permits(uuid) from public,anon,authenticated,service_role;

-- Conserva íntegramente el chequeo F01 y añade el gate antes de abrir datos.
create or replace function private.jobin_quote_draft_actor() returns uuid
language plpgsql stable security definer set search_path='' as $actor$
declare actor uuid:=auth.uid(); sid text:=auth.jwt()->>'session_id';
begin
 if actor is null or sid is null or sid!~'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
  raise exception 'Draft access unavailable' using errcode='42501';
 end if;
 if not exists(select 1 from auth.sessions s where s.id=sid::uuid and s.user_id=actor and (s.not_after is null or s.not_after>now()))
 or not exists(select 1 from public.profiles p where p.id=actor and p.deactivated_at is null and
  (p.account_type='personal' or (p.account_type='company' and exists(select 1 from public.organizations o where o.profile_id=actor))))
 or not private.jobin_jquote_rollout_permits(actor) then
  raise exception 'Draft access unavailable' using errcode='42501';
 end if;
 return actor;
end $actor$;
revoke all on function private.jobin_quote_draft_actor() from public,anon,authenticated,service_role;

-- Durante piloto ambos participantes deben ser elegibles para el rollout.
-- Se conservan las restricciones F03 de actividad y bloqueo en ambas direcciones.
create or replace function private.jobin_service_case_pair_ok(a uuid,b uuid) returns boolean
language sql stable security definer set search_path='' as $pair$
 select a is not null and b is not null and a<>b
 and exists(select 1 from public.profiles p where p.id=a and p.deactivated_at is null)
 and exists(select 1 from public.profiles p where p.id=b and p.deactivated_at is null)
 and not exists(select 1 from public.blocks x where (x.blocker_id=a and x.blocked_id=b) or (x.blocker_id=b and x.blocked_id=a))
 and private.jobin_jquote_rollout_permits(a) and private.jobin_jquote_rollout_permits(b);
$pair$;
revoke all on function private.jobin_service_case_pair_ok(uuid,uuid) from public,anon,authenticated,service_role;

create function private.jobin_jquote_available() returns boolean
language plpgsql stable security definer set search_path='' as $cap$
begin
 perform private.jobin_quote_draft_actor();
 return true;
exception when insufficient_privilege then return false;
end $cap$;
revoke all on function private.jobin_jquote_available() from public,anon,authenticated,service_role;
grant execute on function private.jobin_jquote_available() to authenticated;
create function public.jobin_jquote_available() returns boolean
language sql stable security invoker set search_path='' as $cap$
 select private.jobin_jquote_available();
$cap$;
revoke all on function public.jobin_jquote_available() from public,anon,authenticated,service_role;
grant execute on function public.jobin_jquote_available() to authenticated;
notify pgrst,'reload schema';
