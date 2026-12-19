-- IDENTITY-01 candidate, apply only in one transaction in disposable DB.
-- Legacy tables remain the source of profile data; this private index enforces
-- the shared handle namespace across existing writers, including old clients.
-- Never silently resolve existing collisions or reassign historical handles.
do $preflight$
begin
 if to_regclass('public.jcard_business_details') is null then
  raise exception 'Missing legacy business card table; identity cutover blocked';
 end if;
end $preflight$;
lock table public.jcard_profiles,public.usernames,public.jcard_business_details in share row exclusive mode;

create table private.jobin_identity_handles(
 handle text primary key check(handle=lower(handle) and length(handle)>0),
 subject_id uuid not null,
 subject_kind text not null check(subject_kind in ('profile','legacy-business')),
 sources text[] not null check(cardinality(sources) between 1 and 2)
);
alter table private.jobin_identity_handles enable row level security;
revoke all on private.jobin_identity_handles from public,anon,authenticated,service_role;

-- Profile card and signup username are mirrors of one identity. A legacy
-- business face is a different public identity even if the owner is the same.
-- A pre-existing cross-identity collision fails the entire installation.
insert into private.jobin_identity_handles(handle,subject_id,subject_kind,sources)
select handle,subject_id,subject_kind,array_agg(source order by source)
from (
 select lower(handle) handle,profile_id subject_id,'profile'::text subject_kind,'jcard_profiles'::text source from public.jcard_profiles
 union all
 select lower(username),user_id,'profile','usernames' from public.usernames
 union all
 select lower(business_handle),owner_id,'legacy-business','jcard_business_details' from public.jcard_business_details where business_handle is not null
) s group by handle,subject_id,subject_kind;

create function private.jobin_identity_handle_sync() returns trigger
language plpgsql security definer set search_path='' as $fn$
declare
 old_data jsonb; new_data jsonb; old_handle text; new_handle text;
 old_subject uuid; new_subject uuid; kind text; source text:=tg_table_name;
 id_key text; handle_key text;
begin
 -- This function is not executable by clients; only already-authorized table
 -- writes invoke it. Validate its attachment and never use caller metadata.
 if tg_table_schema<>'public' then raise exception 'Invalid identity source'; end if;
 case source
 when 'jcard_profiles' then id_key:='profile_id';handle_key:='handle';kind:='profile';
 when 'usernames' then id_key:='user_id';handle_key:='username';kind:='profile';
 when 'jcard_business_details' then id_key:='owner_id';handle_key:='business_handle';kind:='legacy-business';
 else raise exception 'Invalid identity source';
 end case;
 if tg_op<>'INSERT' then
  old_data:=to_jsonb(old);old_handle:=lower(old_data->>handle_key);old_subject:=(old_data->>id_key)::uuid;
 end if;
 if tg_op<>'DELETE' then
  new_data:=to_jsonb(new);new_handle:=lower(new_data->>handle_key);new_subject:=(new_data->>id_key)::uuid;
 end if;
 if old_subject is not distinct from new_subject and old_handle is not distinct from new_handle then return null; end if;
 if tg_op='UPDATE' and old_subject is distinct from new_subject then
  raise exception 'Identity source cannot be reassigned' using errcode='42501';
 end if;
 -- Reserve the new name first. The PK and conditional ON CONFLICT serialize
 -- concurrent claims without a check-then-insert race. A same-identity mirror
 -- can reuse the reservation; another identity cannot.
 if new_handle is not null then
  insert into private.jobin_identity_handles as h(handle,subject_id,subject_kind,sources)
  values(new_handle,new_subject,kind,array[source])
  on conflict(handle) do update set sources=case when source=any(h.sources) then h.sources else array_append(h.sources,source) end
  where h.subject_id=excluded.subject_id and h.subject_kind=excluded.subject_kind;
  if not found then raise exception 'Username already in use' using errcode='23505';end if;
 end if;
 -- Release only this source. A mirror retaining the old handle still reserves it.
 if old_handle is not null then
  perform 1 from private.jobin_identity_handles h
   where h.handle=old_handle and h.subject_id=old_subject and h.subject_kind=kind and source=any(h.sources) for update;
  if not found then raise exception 'Identity handle index inconsistent';end if;
  delete from private.jobin_identity_handles h
   where h.handle=old_handle and h.subject_id=old_subject and h.subject_kind=kind and h.sources=array[source];
  if not found then
   update private.jobin_identity_handles h set sources=array_remove(h.sources,source)
    where h.handle=old_handle and h.subject_id=old_subject and h.subject_kind=kind;
  end if;
 end if;
 return null;
end $fn$;
revoke all on function private.jobin_identity_handle_sync() from public,anon,authenticated,service_role;

create trigger jobin_identity_handle_sync after insert or update or delete on public.jcard_profiles
 for each row execute function private.jobin_identity_handle_sync();
create trigger jobin_identity_handle_sync after insert or update or delete on public.usernames
 for each row execute function private.jobin_identity_handle_sync();
create trigger jobin_identity_handle_sync after insert or update or delete on public.jcard_business_details
 for each row execute function private.jobin_identity_handle_sync();

-- Retain the existing availability RPC and return only a boolean; the write
-- trigger remains the actual authority. No data about a private card leaks.
create function private.jobin_identity_business_handle_available(candidate text)
returns boolean language sql stable security definer set search_path='' as $fn$
 select (select auth.uid()) is not null
 and coalesce(candidate ~ '^[a-z][a-z0-9_.]{2,29}$',false)
 and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.deactivated_at is null)
 and not exists(select 1 from private.jobin_identity_handles h where h.handle=candidate
  and not(h.subject_kind='legacy-business' and h.subject_id=(select auth.uid())))
$fn$;
revoke all on function private.jobin_identity_business_handle_available(text) from public,anon,authenticated,service_role;
grant execute on function private.jobin_identity_business_handle_available(text) to authenticated;
create or replace function public.jobeen_business_handle_available(candidate text)
returns boolean language sql stable security invoker set search_path='' as $fn$
 select private.jobin_identity_business_handle_available(candidate)
$fn$;
revoke all on function public.jobeen_business_handle_available(text) from public,anon,authenticated,service_role;
grant execute on function public.jobeen_business_handle_available(text) to authenticated;
notify pgrst,'reload schema';
