-- IDENTITY-01 / canonical business identity dependency, candidate only.
-- Requires identity-handles-01.sql and workspace-01.sql in the same isolated DB.
-- Existing account IDs, company IDs, foreign keys and legacy login behavior stay.
-- No hosted application or public business creation/activation API in this block.
alter table public.profiles
 add column identity_kind text not null default 'account' check(identity_kind in ('account','business')),
 add column login_user_id uuid generated always as
  (case when identity_kind='account' then id else null::uuid end) stored,
 add constraint profiles_login_user_fkey foreign key(login_user_id) references auth.users(id) on delete restrict,
 add constraint profiles_business_type check(identity_kind<>'business' or account_type='company');
-- Install replacement FK BEFORE removing the original constraint. Existing
-- account IDs retain the same required auth.users FK; only company entities
-- may have no login. No existing identity or foreign reference is rewritten.
alter table public.profiles drop constraint profiles_id_fkey;
create unique index profiles_login_user_unique on public.profiles(login_user_id) where login_user_id is not null;

-- The target of a follow is a public profile, not a login. Keep follower_id
-- bound to auth.users; retain every existing relationship, timestamp and PK.
-- Validate the replacement FK before removing the obsolete FK. If hosted
-- historical rows have no matching profile, installation must abort.
alter table public.profile_follows add constraint profile_follows_followed_profile_fkey
 foreign key(followed_id) references public.profiles(id) on delete cascade;
alter table public.profile_follows drop constraint profile_follows_followed_id_fkey;

-- Old account follow behavior is unchanged; canonical business follows must
-- target an active identity and originate from the actual human session.
create function private.jobin_follow_identity_allowed(p_follower uuid,p_target uuid)
returns boolean language sql stable security definer set search_path='' as $fn$
 select exists(select 1 from public.profiles t where t.id=p_target and (
 t.identity_kind='account' or (t.identity_kind='business' and t.deactivated_at is null
 and p_follower=auth.uid() and p_follower<>p_target
 and exists(select 1 from public.profiles a where a.id=p_follower and a.login_user_id=a.id and a.deactivated_at is null)
 and not private.is_blocked(p_follower,p_target))))
$fn$;
revoke all on function private.jobin_follow_identity_allowed(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function private.jobin_follow_identity_allowed(uuid,uuid) to authenticated;
create policy jobin_follow_identity_insert_boundary on public.profile_follows as restrictive for insert to authenticated
 with check(private.jobin_follow_identity_allowed(follower_id,followed_id));


-- An operational business scope must refer to the exact canonical company ID.
-- Collaboration scopes remain unchanged. Historical company rows are not
-- automatically claimed, cloned or assigned to a different actor.
alter table private.jobin_workspaces
 add column business_profile_id uuid generated always as
  (case when kind='business' then id else null::uuid end) stored,
 add constraint workspace_business_company_fkey foreign key(business_profile_id)
  references public.companies(profile_id) on delete restrict;

-- Narrow read restriction: the old public company/organization policies did
-- not filter unpublished business identities. Keep legacy accounts' semantics.
create function private.jobin_company_identity_visible(p_company uuid) returns boolean
language sql stable security definer set search_path='' as $fn$
 select exists(select 1 from public.profiles p where p.id=p_company
  and (p.identity_kind='account' or p.deactivated_at is null))
$fn$;
revoke all on function private.jobin_company_identity_visible(uuid) from public,anon,authenticated,service_role;
grant execute on function private.jobin_company_identity_visible(uuid) to anon,authenticated;
create policy jobin_company_identity_visibility on public.companies as restrictive for select to anon,authenticated
 using(private.jobin_company_identity_visible(profile_id));
create policy jobin_organization_identity_visibility on public.organizations as restrictive for select to anon,authenticated
 using(private.jobin_company_identity_visible(profile_id));

create or replace function private.jobin_workspace_actor() returns uuid
language plpgsql stable security definer set search_path='' as $fn$
declare a uuid:=auth.uid(); sid text:=auth.jwt()->>'session_id';
begin
 if a is null or sid is null or sid!~'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
 then raise exception 'Workspace unavailable' using errcode='42501';end if;
 if not exists(select 1 from auth.sessions s where s.id=sid::uuid and s.user_id=a and (s.not_after is null or s.not_after>now()))
 or not exists(select 1 from public.profiles p where p.id=a and p.login_user_id=a and p.deactivated_at is null)
 or not exists(select 1 from private.jobin_workspace_pilot p where p.actor_id=a)
 then raise exception 'Workspace unavailable' using errcode='42501';end if;
 return a;
end $fn$;

create or replace function private.jobin_workspace_require(p_space uuid,p_permission text) returns uuid
language plpgsql stable security definer set search_path='' as $fn$
declare a uuid:=private.jobin_workspace_actor(); member_role text; w_business boolean;
begin
 select m.role,w.kind='business' into member_role,w_business from private.jobin_workspace_members m join private.jobin_workspaces w on w.id=m.workspace_id
 where m.workspace_id=p_space and m.member_id=a and m.state='active'
 and (w.kind='collaboration' or exists(select 1 from public.profiles p where p.id=w.id and p.identity_kind='business' and p.deactivated_at is null));
 if not found or not coalesce(case p_permission
 when 'workspace.read' then true
 when 'members.manage' then member_role='owner'
 when 'teams.manage' then member_role in ('owner','admin','supervisor')
 when 'projects.manage' then member_role in ('owner','admin','supervisor')
 when 'assignments.manage' then member_role in ('owner','admin','supervisor')
 when 'commercial.manage' then member_role in ('owner','admin','sales')
 when 'employment.manage' then w_business and member_role in ('owner','admin')
 when 'documents.manage' then w_business and member_role in ('owner','admin')
 when 'content.publish' then w_business and member_role in ('owner','admin')
 when 'jshop.manage' then w_business and member_role in ('owner','admin','sales')
 when 'assigned.read' then true
 else false end,false)
 then raise exception 'Workspace permission denied' using errcode='42501';end if;
 return a;
end $fn$;

create or replace function private.jobin_workspace_list(p_after uuid,p_limit integer) returns jsonb
language plpgsql stable security definer set search_path='' as $fn$
declare a uuid:=private.jobin_workspace_actor(); items jsonb;
begin
 if p_limit is null or p_limit not between 1 and 25 then raise exception 'Invalid page' using errcode='22023';end if;
 select coalesce(jsonb_agg(q.value order by q.id),'[]'::jsonb) into items from (
  select w.id,jsonb_build_object('id',w.id,'name',case when w.kind='business' then (select p.display_name from public.profiles p where p.id=w.id) else w.name end,'kind',w.kind,'role',m.role,'state',m.state,'revision',m.revision) value
  from private.jobin_workspace_members m join private.jobin_workspaces w on w.id=m.workspace_id
  where m.member_id=a and m.state in ('active','invited') and (w.kind='collaboration' or exists(select 1 from public.profiles p where p.id=w.id and p.identity_kind='business' and p.deactivated_at is null)) and (p_after is null or w.id>p_after)
  order by w.id limit p_limit) q;
 return jsonb_build_object('items',items,'nextCursor',case when jsonb_array_length(items)=p_limit then items->(p_limit-1)->>'id' else null end);
end $fn$;

create or replace function private.jobin_workspace_member_change(p_space uuid,p_member uuid,p_action text,p_role text,p_expected bigint) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare a uuid:=private.jobin_workspace_actor(); has_member boolean; old_member private.jobin_workspace_members%rowtype; saved private.jobin_workspace_members%rowtype;
begin
 if p_space is null or p_member is null or p_action is null or p_action not in ('invite','accept','decline','revoke','change_role','leave')
 then raise exception 'Invalid membership command' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_space::text,0));
 perform private.jobin_workspace_actor();
 if exists(select 1 from private.jobin_workspaces w where w.id=p_space and w.kind='business'
  and not exists(select 1 from public.profiles p where p.id=w.id and p.identity_kind='business' and p.deactivated_at is null))
 then raise exception 'Business not active' using errcode='42501';end if;
 if p_action in ('invite','revoke','change_role') then
  perform private.jobin_workspace_require(p_space,'members.manage');
  if p_member=a then raise exception 'Owner role cannot be changed' using errcode='42501';end if;
 elsif p_member<>a then raise exception 'Membership unavailable' using errcode='42501';end if;
 select * into old_member from private.jobin_workspace_members m where m.workspace_id=p_space and m.member_id=p_member for update;
 has_member:=found;
 if p_action='invite' then
  if p_role is null or p_role not in ('admin','supervisor','sales','member') then raise exception 'Invalid role' using errcode='22023';end if;
  if not exists(select 1 from public.profiles p where p.id=p_member and p.login_user_id=p_member and p.deactivated_at is null)
  or exists(select 1 from public.blocks b where (b.blocker_id=a and b.blocked_id=p_member) or (b.blocker_id=p_member and b.blocked_id=a))
  then raise exception 'Member unavailable' using errcode='42501';end if;
  if not has_member then
   if p_expected is not null then raise exception 'Membership changed' using errcode='40001';end if;
   insert into private.jobin_workspace_members(workspace_id,member_id,role,state) values(p_space,p_member,p_role,'invited') returning * into saved;
  else
   if old_member.state<>'revoked' or old_member.revision is distinct from p_expected then raise exception 'Membership changed' using errcode='40001';end if;
   update private.jobin_workspace_members m set state='invited',role=p_role,revision=m.revision+1
   where m.workspace_id=p_space and m.member_id=p_member returning * into saved;
  end if;
 else
  if not has_member or old_member.role='owner' or p_expected is null or old_member.revision<>p_expected
  then raise exception 'Membership unavailable or changed' using errcode='42501';end if;
  if p_action='accept' and old_member.state='invited' then
   if exists(select 1 from private.jobin_workspace_members owner_member join public.blocks b
    on (b.blocker_id=owner_member.member_id and b.blocked_id=a) or (b.blocker_id=a and b.blocked_id=owner_member.member_id)
    where owner_member.workspace_id=p_space and owner_member.role='owner' and owner_member.state='active') then raise exception 'Invitation unavailable' using errcode='42501';end if;
   update private.jobin_workspace_members m set state='active',revision=m.revision+1
   where m.workspace_id=p_space and m.member_id=p_member returning * into saved;
  elsif (p_action='decline' and old_member.state='invited') or (p_action='leave' and old_member.state='active')
   or (p_action='revoke' and old_member.state in ('invited','active')) then
   update private.jobin_workspace_members m set state='revoked',revision=m.revision+1
   where m.workspace_id=p_space and m.member_id=p_member returning * into saved;
  elsif p_action='change_role' and old_member.state='active' and p_role in ('admin','supervisor','sales','member') then
   update private.jobin_workspace_members m set role=p_role,revision=m.revision+1
   where m.workspace_id=p_space and m.member_id=p_member returning * into saved;
  else raise exception 'Invalid membership transition' using errcode='22023';end if;
 end if;
 return jsonb_build_object('workspaceId',saved.workspace_id,'memberId',saved.member_id,'role',saved.role,'state',saved.state,'revision',saved.revision);
end $fn$;

-- Internal draft constructor for disposable integration tests and subsequent
-- complete workflow. No execute grants to API roles. Authorization is still
-- based on the real human session, pilot and workspace membership.
-- No activation, transfer, arbitrary owner reassignment, or fake Auth user.
create function private.jobin_create_business_draft(p_id uuid,p_name text,p_handle text) returns uuid
language plpgsql security definer set search_path='' as $fn$
declare a uuid:=private.jobin_workspace_actor(); existing_profile public.profiles%rowtype;
begin
 if p_id is null or p_id='00000000-0000-0000-0000-000000000000'::uuid
 or p_name is null or char_length(btrim(p_name)) not between 1 and 100
 or p_handle is null or p_handle !~ '^[a-z][a-z0-9_]{2,29}$'
 then raise exception 'Invalid business identity' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_id::text,0));
 perform private.jobin_workspace_actor();
 select * into existing_profile from public.profiles p where p.id=p_id;
 if found then
  if existing_profile.identity_kind<>'business' or existing_profile.deactivated_at is null
   or existing_profile.display_name<>btrim(p_name)
   or not exists(select 1 from public.jcard_profiles j where j.profile_id=p_id and j.handle=p_handle)
   or not exists(select 1 from private.jobin_workspaces w join private.jobin_workspace_members m on m.workspace_id=w.id
     where w.id=p_id and w.kind='business' and w.created_by=a and m.member_id=a and m.role='owner' and m.state='active')
  then raise exception 'Business identity unavailable' using errcode='42501';end if;
  return p_id;
 end if;
 if exists(select 1 from auth.users u where u.id=p_id) or exists(select 1 from private.jobin_workspaces w where w.id=p_id)
 then raise exception 'Business identity unavailable' using errcode='42501';end if;
 -- profile and JCard bootstrap already exist; canonical companies and
 -- organizations are reused, not recreated in a new business catalog.
 insert into public.profiles(id,identity_kind,account_type,display_name,deactivated_at)
 values(p_id,'business','company',btrim(p_name),now());
 update public.jcard_profiles set handle=p_handle where profile_id=p_id;
 insert into public.companies(profile_id,legal_name) values(p_id,btrim(p_name));
 insert into private.jobin_workspaces(id,created_by,name,kind) values(p_id,a,btrim(p_name),'business');
 insert into private.jobin_workspace_members(workspace_id,member_id,role,state) values(p_id,a,'owner','active');
 return p_id;
end $fn$;
revoke all on function private.jobin_create_business_draft(uuid,text,text) from public,anon,authenticated,service_role;
notify pgrst,'reload schema';
