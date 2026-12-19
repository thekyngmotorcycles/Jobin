-- IDENTITY-01 candidate. Requires canonical identity, verified employment,
-- and work-media-privacy.sql. No provider, quota or publication activation.
-- employer_id records professional context; business_author_id is an explicit
-- choice, never inferred from existing historical employer_id values.
alter table public.work_media add column business_author_id uuid references public.companies(profile_id) on delete restrict,
 add constraint jobin_work_media_business_context check(business_author_id is null or (employer_id is not null and business_author_id=employer_id));
create index jobin_work_media_business_history on public.work_media(business_author_id,created_at desc,id) where business_author_id is not null;

create function private.jobin_company_media_representation(p_actor uuid,p_company uuid,p_profession text)
returns boolean language sql stable security definer set search_path='' as $fn$
 select p_actor is not null and p_company is not null and exists(
 select 1 from public.profiles b join public.employment_records e on e.company_id=b.id
 join public.organization_representatives r on r.employment_id=e.id
 join public.organization_scopes s on s.organization_id=b.id and s.profession_code=p_profession and s.active
 join public.profiles w on w.id=e.worker_id
 where b.id=p_company and b.identity_kind='business' and b.deactivated_at is null
 and w.id=p_actor and w.login_user_id=w.id and w.deactivated_at is null
 and e.worker_consented_at is not null and e.company_approved_at is not null and e.ended_on is null
 and r.can_represent and private.is_verified_company(b.id)
 and not private.is_blocked(w.id,b.id) and private.safety_can_publish(w.id))
$fn$;
revoke all on function private.jobin_company_media_representation(uuid,uuid,text) from public,anon,authenticated,service_role;

create function private.jobin_company_media_current(p_media uuid) returns boolean
language sql stable security definer set search_path='' as $fn$
 select exists(select 1 from public.work_media m where m.id=p_media and
 (m.business_author_id is null or private.jobin_company_media_representation(m.creator_id,m.business_author_id,m.profession_code)))
$fn$;
revoke all on function private.jobin_company_media_current(uuid) from public,anon,authenticated,service_role;

-- Only a trusted entry point can bind the just-created pending media. The
-- human creator, employer, original upload and moderation job stay intact.
create function private.jobin_bind_company_media(p_media uuid,p_company uuid) returns uuid
language plpgsql security definer set search_path='' as $fn$
declare a uuid:=private.jobin_workspace_actor(); m public.work_media%rowtype;
begin
 if p_company is null or p_media is null then raise exception 'Company media unavailable' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));
 select * into m from public.work_media where id=p_media and creator_id=a and status='pending' for update;
 if not found or m.employer_id is distinct from p_company or m.business_author_id is not null
 or m.activity='interview' or not private.jobin_company_media_representation(a,p_company,m.profession_code)
 then raise exception 'Company representation required' using errcode='42501';end if;
 update public.work_media set business_author_id=p_company where id=p_media;
 return p_media;
end $fn$;
revoke all on function private.jobin_bind_company_media(uuid,uuid) from public,anon,authenticated,service_role;

-- Guard existing provider preparation/moderation/publish transitions too.
-- Historical published work retains attribution after worker departure.
create function private.jobin_company_media_transition() returns trigger
language plpgsql security definer set search_path='' as $fn$
begin
 if old.business_author_id is not null and
 (new.business_author_id is distinct from old.business_author_id or new.creator_id is distinct from old.creator_id
 or new.employer_id is distinct from old.employer_id or new.profession_code is distinct from old.profession_code)
 then raise exception 'Company media provenance is immutable' using errcode='42501';end if;
 if new.business_author_id is not null and new.status in ('processing','moderating','live','published')
 and (new.status is distinct from old.status or new.safety_lease_until is distinct from old.safety_lease_until)
 and not private.jobin_company_media_representation(new.creator_id,new.business_author_id,new.profession_code)
 then raise exception 'Company representation no longer active' using errcode='42501';end if;
 return new;
end $fn$;
revoke all on function private.jobin_company_media_transition() from public,anon,authenticated,service_role;
create trigger jobin_company_media_transition before update on public.work_media for each row execute function private.jobin_company_media_transition();

-- Reuse original work-live RPC and its consent/profession/provider checks.
-- Explicit enterprise request, no fake Auth user or administrator impersonation.
create function private.jobin_request_company_live(p_company uuid,p_title text,p_profession text,p_activity text,p_visibility text,p_consent boolean)
returns uuid language plpgsql security definer set search_path='' as $fn$
declare a uuid:=private.jobin_workspace_actor(); result uuid;
begin
 if p_company is null or p_activity is null or p_activity='interview' then raise exception 'Company live unavailable' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));
 if not private.jobin_company_media_representation(a,p_company,p_profession) then raise exception 'Company representation required' using errcode='42501';end if;
 result:=public.jobin_request_work_live(p_title,p_profession,p_activity,p_company,p_visibility,p_consent);
 return private.jobin_bind_company_media(result,p_company);
end $fn$;
create function public.jobin_request_company_live(p_company uuid,p_title text,p_profession text,p_activity text,p_visibility text,p_consent boolean)
returns uuid language sql security invoker set search_path='' as $$select private.jobin_request_company_live($1,$2,$3,$4,$5,$6)$$;
revoke all on function private.jobin_request_company_live(uuid,text,text,text,text,boolean),public.jobin_request_company_live(uuid,text,text,text,text,boolean) from public,anon,authenticated,service_role;
grant execute on function private.jobin_request_company_live(uuid,text,text,text,text,boolean),public.jobin_request_company_live(uuid,text,text,text,text,boolean) to authenticated;

-- A future trusted clipping pipeline must use the original ended live as its
-- source. This is a source validation contract, NOT a clip extraction RPC.
-- Do not accept arbitrary uploaded video as verified live-derived evidence.
create function private.jobin_company_highlight_source(p_live uuid,p_actor uuid) returns uuid
language plpgsql stable security definer set search_path='' as $fn$
declare result uuid;
begin
 select m.business_author_id into result from public.work_media m
 where m.id=p_live and m.creator_id=p_actor and m.kind='live' and m.status='ended'
 and m.visibility='public' and m.business_author_id is not null
 and private.jobin_company_media_representation(p_actor,m.business_author_id,m.profession_code);
 if not found then raise exception 'Company live source unavailable' using errcode='42501';end if;
 return result;
end $fn$;
revoke all on function private.jobin_company_highlight_source(uuid,uuid) from public,anon,authenticated,service_role;

-- Keep existing catalog/detail privacy and batch the public company name.
-- No separate per-item lookup, no company link inferred for legacy content.
create or replace function jobeen_private.can_view_work_media(media uuid)
returns boolean language sql stable security definer set search_path='' as $access$
 select (select auth.uid()) is not null
 and exists(select 1 from public.profiles v where v.id=(select auth.uid()) and v.deactivated_at is null)
 and exists (
  select 1 from public.work_media m join public.profiles p on p.id=m.creator_id
  where m.id=media and p.deactivated_at is null
   and (m.business_author_id is null or exists(select 1 from public.profiles b where b.id=m.business_author_id and b.identity_kind='business' and b.deactivated_at is null and not private.is_blocked(b.id,auth.uid())))
   and (m.creator_id=(select auth.uid()) or not private.is_blocked(m.creator_id,(select auth.uid())))
   and (m.creator_id=(select auth.uid()) or m.visibility='public'
    or (m.kind='live' and exists(select 1 from public.live_sessions ls join public.live_participants lp on lp.session_id=ls.id
     where ls.work_media_id=m.id and lp.profile_id=(select auth.uid()) and lp.accepted_at is not null)))
 )
$access$;
create or replace function jobeen_private.work_media_detail(media uuid)
returns jsonb language sql stable security definer set search_path='' as $detail$
 select jsonb_build_object('id',m.id,'creatorId',m.creator_id,'author',p.display_name,'title',m.title,
 'kind',m.kind,'status',m.status,'employerId',m.employer_id,'businessAuthorId',m.business_author_id, 'businessName',b.display_name,
 'playbackUrl',case when (m.status='published' or (m.status='live' and m.safety_lease_until>now() and private.safety_ready(true) and private.jobin_company_media_current(m.id)))
 then m.playback_url else null end)
 from public.work_media m join public.profiles p on p.id=m.creator_id left join public.profiles b on b.id=m.business_author_id
 where m.id=media and jobeen_private.can_view_work_media(m.id)
 and (m.creator_id=(select auth.uid()) or m.status='published'
  or (m.status='live' and m.safety_lease_until>now() and private.safety_ready(true)))
$detail$;
create or replace function jobeen_private.public_work_media_catalog()
returns jsonb language sql stable security definer set search_path='' as $catalog$
 select coalesce(jsonb_agg(to_jsonb(m)),'[]'::jsonb) from (
 select wm.id,wm.title,wm.kind,wm.creator_id,wm.business_author_id,b.display_name as business_name from public.work_media wm left join public.profiles b on b.id=wm.business_author_id
 where wm.visibility='public' and jobeen_private.can_view_work_media(wm.id)
 and (wm.status='published' or (wm.status='live' and wm.safety_lease_until>now() and private.safety_ready(true) and private.jobin_company_media_current(wm.id)))
 order by wm.created_at desc,wm.id limit 100) m
$catalog$;
notify pgrst,'reload schema';
