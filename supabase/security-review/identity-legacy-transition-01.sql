-- IDENTITY-01: explicit legacy transition preparation. Candidate only.
-- Existing account, legacy card, handles, QR, data ownership and Auth remain
-- unchanged. A transition proposal is not a claim, migration or permission.
create table private.jobin_legacy_business_transition(
 actor_id uuid not null references auth.users(id) on delete restrict,
 source_kind text not null check(source_kind in ('company-account','business-card')),
 company_id uuid not null references public.companies(profile_id) on delete restrict,
 source_name text not null,
 source_handle text,
 target_handle text not null,
 state text not null default 'planned' check(state in ('planned','cancelled')),
 revision bigint not null default 1 check(revision between 1 and 9007199254740991),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 primary key(actor_id,source_kind)
);
create unique index jobin_legacy_transition_target on private.jobin_legacy_business_transition(company_id) where state='planned';
alter table private.jobin_legacy_business_transition enable row level security;
revoke all on private.jobin_legacy_business_transition from public,anon,authenticated,service_role;

-- Read only the authenticated user's own source, never accept a source owner
-- from the caller. The legacy face and legacy company account are distinct.
create function private.jobin_legacy_business_source(p_actor uuid,p_kind text)
returns table(source_name text,source_handle text)
language sql stable security definer set search_path='' as $fn$
 select p.display_name,j.handle from public.profiles p
 join public.companies c on c.profile_id=p.id join public.jcard_profiles j on j.profile_id=p.id
 where p_kind='company-account' and p.id=p_actor and p.login_user_id=p.id and p.account_type='company' and p.deactivated_at is null
 union all
 select b.name,b.business_handle from public.jcard_business_details b join public.profiles p on p.id=b.owner_id
 where p_kind='business-card' and b.owner_id=p_actor and p.login_user_id=p.id and p.deactivated_at is null
 and nullif(btrim(b.name),'') is not null
$fn$;
revoke all on function private.jobin_legacy_business_source(uuid,text) from public,anon,authenticated,service_role;

create function private.jobin_legacy_business_inventory() returns jsonb
language plpgsql stable security definer set search_path='' as $fn$
declare a uuid:=private.jobin_workspace_actor();sources jsonb;plans jsonb;
begin
 select coalesce(jsonb_agg(jsonb_build_object('kind',k.kind,'name',s.source_name,'handle',s.source_handle) order by k.kind),'[]'::jsonb)
 into sources from (values('company-account'::text),('business-card'::text)) k(kind)
 cross join lateral private.jobin_legacy_business_source(a,k.kind) s;
 select coalesce(jsonb_agg(jsonb_build_object('sourceKind',t.source_kind,'companyId',t.company_id,
 'sourceName',t.source_name,'sourceHandle',t.source_handle,'targetHandle',t.target_handle,
 'state',t.state,'revision',t.revision,
 'sourceChanged',not exists(select 1 from private.jobin_legacy_business_source(a,t.source_kind) s
 where s.source_name=t.source_name and s.source_handle is not distinct from t.source_handle),
 'targetChanged',not exists(select 1 from public.jcard_profiles j join public.profiles p on p.id=j.profile_id
 join private.jobin_workspace_members m on m.workspace_id=p.id
 where p.id=t.company_id and p.identity_kind='business' and p.deactivated_at is not null and j.handle=t.target_handle
 and m.member_id=a and m.role='owner' and m.state='active')) order by t.source_kind),'[]'::jsonb)
 into plans from private.jobin_legacy_business_transition t where t.actor_id=a;
 -- Presence flags describe account-scoped data, not attribution to either
 -- legacy face. Do not count entire histories or copy personal content.
 return jsonb_build_object('sources',sources,'plans',plans,'dataRemainsOnAccount',true,
 'accountData',jsonb_build_object(
 'posts',exists(select 1 from public.jobeen_feed_posts where author_id=a),
 'videos',exists(select 1 from public.work_media where creator_id=a),
 'listings',exists(select 1 from public.jshop_listings where seller_id=a),
 'followers',exists(select 1 from public.profile_follows where followed_id=a),
 'credentials',exists(select 1 from public.credential_requests where owner_id=a),
 'conversations',exists(select 1 from public.jshop_conversations where seller_id=a or buyer_id=a)));
end $fn$;

create function private.jobin_legacy_business_plan(p_source text,p_company uuid,p_expected bigint) returns bigint
language plpgsql security definer set search_path='' as $fn$
declare a uuid:=private.jobin_workspace_actor();s record;h text;old_plan private.jobin_legacy_business_transition;result bigint;
begin
 if p_source is null or p_source not in ('company-account','business-card') or p_company is null
 then raise exception 'Transition unavailable' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_legacy_transition:'||a::text,0));
 perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));
 perform private.jobin_business_owner_or_admin(p_company,true);
 -- Only the creator/current owner of an unpublished canonical draft may
 -- plan their own legacy source. No already-public company can be claimed.
 select j.handle into h from public.profiles p join public.jcard_profiles j on j.profile_id=p.id
 join private.jobin_workspaces w on w.id=p.id
 where p.id=p_company and p.identity_kind='business' and p.deactivated_at is not null and w.created_by=a;
 if not found then raise exception 'Transition draft unavailable' using errcode='42501';end if;
 select * into s from private.jobin_legacy_business_source(a,p_source);
 if not found then raise exception 'Legacy source unavailable' using errcode='42501';end if;
 select * into old_plan from private.jobin_legacy_business_transition where actor_id=a and source_kind=p_source for update;
 if found then
 if old_plan.state='planned' and old_plan.company_id=p_company and old_plan.source_name=s.source_name
 and old_plan.source_handle is not distinct from s.source_handle and old_plan.target_handle=h
 and (p_expected is null or p_expected=old_plan.revision) then return old_plan.revision;end if;
 if p_expected is distinct from old_plan.revision then raise exception 'Transition changed' using errcode='40001';end if;
 update private.jobin_legacy_business_transition set company_id=p_company,source_name=s.source_name,source_handle=s.source_handle,target_handle=h,
 state='planned',revision=revision+1,updated_at=now() where actor_id=a and source_kind=p_source returning revision into result;
 else
 if p_expected is not null then raise exception 'Transition changed' using errcode='40001';end if;
 insert into private.jobin_legacy_business_transition(actor_id,source_kind,company_id,source_name,source_handle,target_handle)
 values(a,p_source,p_company,s.source_name,s.source_handle,h) returning revision into result;
 end if;
 return result;
end $fn$;

create function private.jobin_legacy_business_cancel(p_source text,p_expected bigint) returns bigint
language plpgsql security definer set search_path='' as $fn$
declare a uuid:=private.jobin_workspace_actor();t private.jobin_legacy_business_transition;result bigint;
begin
 if p_source is null or p_source not in ('company-account','business-card') or p_expected is null
 then raise exception 'Transition unavailable' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_legacy_transition:'||a::text,0));
 select * into t from private.jobin_legacy_business_transition where actor_id=a and source_kind=p_source for update;
 if not found or t.revision<>p_expected then raise exception 'Transition unavailable' using errcode='42501';end if;
 if t.state='cancelled' then return t.revision;end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||t.company_id::text,0));
 update private.jobin_legacy_business_transition set state='cancelled',revision=revision+1,updated_at=now()
 where actor_id=a and source_kind=p_source returning revision into result;
 return result;
end $fn$;

create or replace function private.jobin_business_publish(p_company uuid,p_expected bigint) returns bigint
language plpgsql security definer set search_path='' as $fn$
declare a uuid;result bigint;
begin
 if p_company is null or p_expected is null then raise exception 'Business unavailable' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));
 a:=private.jobin_business_owner_or_admin(p_company,true);
 -- A proposed transition must be resolved by a separately reviewed cutover,
 -- or explicitly cancelled before ordinary independent publication.
 if exists(select 1 from private.jobin_legacy_business_transition t where t.company_id=p_company and t.state='planned')
 then raise exception 'Legacy transition pending' using errcode='42501';end if;
 if not exists(select 1 from private.jobin_business_publication_pilot where company_id=p_company)
 then raise exception 'Business publication not enabled' using errcode='42501';end if;
 -- Profile publication does not grant verified status or accreditation.
 if not exists(select 1 from public.profiles where id=p_company and deactivated_at is not null and nullif(btrim(industry),'') is not null)
 then raise exception 'Draft and category required' using errcode='42501';end if;
 update private.jobin_workspaces set profile_revision=profile_revision+1 where id=p_company and profile_revision=p_expected returning profile_revision into result;
 if not found then raise exception 'Business profile changed' using errcode='40001';end if;
 update public.profiles set deactivated_at=null where id=p_company;
 return result;
end $fn$;

create function public.jobin_legacy_business_inventory() returns jsonb language sql stable security invoker set search_path='' as $api$select private.jobin_legacy_business_inventory()$api$;
create function public.jobin_legacy_business_plan(p_source text,p_company uuid,p_expected bigint) returns bigint language sql security invoker set search_path='' as $api$select private.jobin_legacy_business_plan($1,$2,$3)$api$;
create function public.jobin_legacy_business_cancel(p_source text,p_expected bigint) returns bigint language sql security invoker set search_path='' as $api$select private.jobin_legacy_business_cancel($1,$2)$api$;
revoke all on function private.jobin_legacy_business_inventory(),
 public.jobin_legacy_business_inventory(),
 private.jobin_legacy_business_plan(text,uuid,bigint),
 public.jobin_legacy_business_plan(text,uuid,bigint),
 private.jobin_legacy_business_cancel(text,bigint),
 public.jobin_legacy_business_cancel(text,bigint) from public,anon,authenticated,service_role;
grant execute on function private.jobin_legacy_business_inventory(),
 public.jobin_legacy_business_inventory(),
 private.jobin_legacy_business_plan(text,uuid,bigint),
 public.jobin_legacy_business_plan(text,uuid,bigint),
 private.jobin_legacy_business_cancel(text,bigint),
 public.jobin_legacy_business_cancel(text,bigint) to authenticated;
notify pgrst,'reload schema';
