-- IDENTITY-01 transition guard: collaboration pilot only; canonical business identity not implemented.
-- No automatic migration; existing profiles, companies, employment and JQuote are untouched.
create table private.jobin_workspace_pilot(
 actor_id uuid primary key references public.profiles(id) on delete cascade
);
create table private.jobin_workspaces(
 id uuid primary key check(id<>'00000000-0000-0000-0000-000000000000'::uuid),
 created_by uuid not null references public.profiles(id) on delete restrict,
 name text not null check(char_length(btrim(name)) between 1 and 120),
 kind text not null check(kind in ('business','collaboration')),
 created_at timestamptz not null default now()
);
create table private.jobin_workspace_members(
 workspace_id uuid not null references private.jobin_workspaces(id) on delete cascade,
 member_id uuid not null references public.profiles(id) on delete cascade,
 role text not null check(role in ('owner','admin','supervisor','sales','member')),
 state text not null check(state in ('invited','active','revoked')),
 revision bigint not null default 1 check(revision between 1 and 9007199254740991),
 primary key(workspace_id,member_id),
 check(role<>'owner' or state='active')
);
create unique index jobin_workspace_one_owner on private.jobin_workspace_members(workspace_id) where role='owner';
create index jobin_workspace_member_list on private.jobin_workspace_members(member_id,workspace_id);
alter table private.jobin_workspace_pilot enable row level security;
alter table private.jobin_workspaces enable row level security;
alter table private.jobin_workspace_members enable row level security;
revoke all on private.jobin_workspace_pilot,private.jobin_workspaces,private.jobin_workspace_members from public,anon,authenticated,service_role;

create function private.jobin_workspace_actor() returns uuid
language plpgsql stable security definer set search_path='' as $fn$
declare a uuid:=auth.uid(); sid text:=auth.jwt()->>'session_id';
begin
 if a is null or sid is null or sid!~'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
 then raise exception 'Workspace unavailable' using errcode='42501';end if;
 if not exists(select 1 from auth.sessions s where s.id=sid::uuid and s.user_id=a and (s.not_after is null or s.not_after>now()))
 or not exists(select 1 from public.profiles p where p.id=a and p.deactivated_at is null)
 or not exists(select 1 from private.jobin_workspace_pilot p where p.actor_id=a)
 then raise exception 'Workspace unavailable' using errcode='42501';end if;
 return a;
end $fn$;

-- Stable shared server contract for TEAM-PROJECTS. Membership alone is not a
-- permission to administer people, to read sales data, or to manage assignments.
-- New modules must apply their own row-level constraints after this guard.
create function private.jobin_workspace_require(p_space uuid,p_permission text) returns uuid
language plpgsql stable security definer set search_path='' as $fn$
declare a uuid:=private.jobin_workspace_actor(); member_role text;
begin
 select m.role into member_role from private.jobin_workspace_members m
 where m.workspace_id=p_space and m.member_id=a and m.state='active';
 if not found or not coalesce(case p_permission
 when 'workspace.read' then true
 when 'members.manage' then member_role='owner'
 when 'teams.manage' then member_role in ('owner','admin','supervisor')
 when 'projects.manage' then member_role in ('owner','admin','supervisor')
 when 'assignments.manage' then member_role in ('owner','admin','supervisor')
 when 'commercial.manage' then member_role in ('owner','admin','sales')
 when 'assigned.read' then true
 else false end,false)
 then raise exception 'Workspace permission denied' using errcode='42501';end if;
 return a;
end $fn$;

create function private.jobin_workspace_available() returns boolean
language plpgsql stable security definer set search_path='' as $fn$
begin perform private.jobin_workspace_actor();return true;
exception when insufficient_privilege then return false;end $fn$;

create function private.jobin_workspace_list(p_after uuid,p_limit integer) returns jsonb
language plpgsql stable security definer set search_path='' as $fn$
declare a uuid:=private.jobin_workspace_actor(); items jsonb;
begin
 if p_limit is null or p_limit not between 1 and 25 then raise exception 'Invalid page' using errcode='22023';end if;
 select coalesce(jsonb_agg(q.value order by q.id),'[]'::jsonb) into items from (
  select w.id,jsonb_build_object('id',w.id,'name',w.name,'kind',w.kind,'role',m.role,'state',m.state,'revision',m.revision) value
  from private.jobin_workspace_members m join private.jobin_workspaces w on w.id=m.workspace_id
  where m.member_id=a and m.state in ('active','invited') and (p_after is null or w.id>p_after)
  order by w.id limit p_limit) q;
 return jsonb_build_object('items',items,'nextCursor',case when jsonb_array_length(items)=p_limit then items->(p_limit-1)->>'id' else null end);
end $fn$;

-- Stable caller-supplied UUID makes creation retry-safe, without trusting it for access.
create function private.jobin_workspace_create(p_space uuid,p_name text,p_kind text) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare a uuid:=private.jobin_workspace_actor(); w private.jobin_workspaces%rowtype;
begin
 if p_space is null or p_space='00000000-0000-0000-0000-000000000000'::uuid or p_name is null
 or char_length(btrim(p_name)) not between 1 and 120 or p_kind is null or p_kind not in ('business','collaboration')
 then raise exception 'Invalid workspace' using errcode='22023';end if;
 -- A business must be created through the canonical company identity, never as an orphan operational space.
 if p_kind='business' then raise exception 'Canonical business identity required' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_workspace_actor:'||a::text,0));
 perform private.jobin_workspace_actor();
 select * into w from private.jobin_workspaces x where x.id=p_space;
 if found then
  if w.created_by<>a or w.name<>btrim(p_name) or w.kind<>p_kind then raise exception 'Workspace unavailable' using errcode='42501';end if;
 else
  insert into private.jobin_workspaces(id,created_by,name,kind) values(p_space,a,btrim(p_name),p_kind) returning * into w;
  insert into private.jobin_workspace_members(workspace_id,member_id,role,state) values(p_space,a,'owner','active');
 end if;
 return jsonb_build_object('id',w.id,'name',w.name,'kind',w.kind,'role','owner','state','active','revision',1);
end $fn$;

-- Explicit invite, accept, decline and revoke. Owner only may grant roles.
-- No automatic conversion of employment, contact, public profile or subscription.
create function private.jobin_workspace_member_change(p_space uuid,p_member uuid,p_action text,p_role text,p_expected bigint) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare a uuid:=private.jobin_workspace_actor(); has_member boolean; old_member private.jobin_workspace_members%rowtype; saved private.jobin_workspace_members%rowtype;
begin
 if p_space is null or p_member is null or p_action is null or p_action not in ('invite','accept','decline','revoke','change_role','leave')
 then raise exception 'Invalid membership command' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_space::text,0));
 perform private.jobin_workspace_actor();
 if p_action in ('invite','revoke','change_role') then
  perform private.jobin_workspace_require(p_space,'members.manage');
  if p_member=a then raise exception 'Owner role cannot be changed' using errcode='42501';end if;
 elsif p_member<>a then raise exception 'Membership unavailable' using errcode='42501';end if;
 select * into old_member from private.jobin_workspace_members m where m.workspace_id=p_space and m.member_id=p_member for update;
 has_member:=found;
 if p_action='invite' then
  if p_role is null or p_role not in ('admin','supervisor','sales','member') then raise exception 'Invalid role' using errcode='22023';end if;
  if not exists(select 1 from public.profiles p where p.id=p_member and p.deactivated_at is null)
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
   if exists(select 1 from private.jobin_workspaces w join public.blocks b
    on (b.blocker_id=w.created_by and b.blocked_id=a) or (b.blocker_id=a and b.blocked_id=w.created_by)
    where w.id=p_space) then raise exception 'Invitation unavailable' using errcode='42501';end if;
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

create function public.jobin_workspace_available() returns boolean language sql stable security invoker set search_path='' as $$select private.jobin_workspace_available()$$;
create function public.jobin_workspace_list(p_after uuid,p_limit integer) returns jsonb language sql stable security invoker set search_path='' as $$select private.jobin_workspace_list($1,$2)$$;
create function public.jobin_workspace_create(p_space uuid,p_name text,p_kind text) returns jsonb language sql security invoker set search_path='' as $$select private.jobin_workspace_create($1,$2,$3)$$;
create function public.jobin_workspace_member_change(p_space uuid,p_member uuid,p_action text,p_role text,p_expected bigint) returns jsonb language sql security invoker set search_path='' as $$select private.jobin_workspace_member_change($1,$2,$3,$4,$5)$$;
revoke all on function private.jobin_workspace_actor(),private.jobin_workspace_require(uuid,text),
 private.jobin_workspace_available(),private.jobin_workspace_list(uuid,integer),private.jobin_workspace_create(uuid,text,text),private.jobin_workspace_member_change(uuid,uuid,text,text,bigint),
 public.jobin_workspace_available(),public.jobin_workspace_list(uuid,integer),public.jobin_workspace_create(uuid,text,text),public.jobin_workspace_member_change(uuid,uuid,text,text,bigint)
 from public,anon,authenticated,service_role;
grant execute on function private.jobin_workspace_available(),private.jobin_workspace_list(uuid,integer),private.jobin_workspace_create(uuid,text,text),
 private.jobin_workspace_member_change(uuid,uuid,text,text,bigint),public.jobin_workspace_available(),public.jobin_workspace_list(uuid,integer),
 public.jobin_workspace_create(uuid,text,text),public.jobin_workspace_member_change(uuid,uuid,text,text,bigint) to authenticated;
notify pgrst,'reload schema';
