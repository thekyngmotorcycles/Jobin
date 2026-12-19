-- IDENTITY-01 candidate: actual create/edit/list/publish workflow for new businesses.
-- No hosted changes. Empty allowlists = disabled. Do not assign legacy accounts
-- or import legacy cards as new businesses without a separately authorized mapping.
create table private.jobin_business_creation_pilot(
 actor_id uuid primary key references auth.users(id) on delete restrict
);
create table private.jobin_business_publication_pilot(
 company_id uuid primary key references public.companies(profile_id) on delete restrict
);
alter table private.jobin_business_creation_pilot enable row level security;
alter table private.jobin_business_publication_pilot enable row level security;
revoke all on private.jobin_business_creation_pilot,private.jobin_business_publication_pilot from public,anon,authenticated,service_role;

-- Revision covers profile edits and publication, independent of membership.
-- Existing candidate entities need no invented revision until installed.
alter table private.jobin_workspaces add column profile_revision bigint not null default 1 check(profile_revision between 1 and 9007199254740991);

create function private.jobin_business_owner_or_admin(p_company uuid,p_owner_only boolean) returns uuid
language plpgsql stable security definer set search_path='' as $fn$
declare a uuid:=private.jobin_workspace_actor();
begin
 if p_company is null or not exists(select 1 from private.jobin_workspace_members m
 join private.jobin_workspaces w on w.id=m.workspace_id join public.profiles p on p.id=w.id
 where w.id=p_company and w.kind='business' and p.identity_kind='business'
 and m.member_id=a and m.state='active' and (m.role='owner' or (not p_owner_only and m.role='admin')))
 then raise exception 'Business unavailable' using errcode='42501';end if;
 return a;
end $fn$;
revoke all on function private.jobin_business_owner_or_admin(uuid,boolean) from public,anon,authenticated,service_role;

create function private.jobin_business_create(p_id uuid,p_name text,p_handle text) returns uuid
language plpgsql security definer set search_path='' as $fn$
declare a uuid:=private.jobin_workspace_actor();
begin
 if not exists(select 1 from private.jobin_business_creation_pilot where actor_id=a) then raise exception 'Business creation unavailable' using errcode='42501';end if;
 -- Serialize creation by actor, not globally. Keep the pilot resource bound.
 perform pg_advisory_xact_lock(hashtextextended('jobin_business_create:'||a::text,0));
 perform private.jobin_workspace_actor();
 if not exists(select 1 from private.jobin_business_creation_pilot where actor_id=a) then raise exception 'Business creation unavailable' using errcode='42501';end if;
 if not exists(select 1 from private.jobin_workspaces where id=p_id and created_by=a)
 and (select count(*) from private.jobin_workspaces where created_by=a and kind='business' and created_at>now()-interval '24 hours')>=10
 then raise exception 'Daily business creation limit' using errcode='42501';end if;
 return private.jobin_create_business_draft(p_id,btrim(p_name),lower(btrim(p_handle)));
end $fn$;

create function private.jobin_business_management_page(p_after uuid,p_limit integer) returns jsonb
language plpgsql stable security definer set search_path='' as $fn$
declare a uuid:=private.jobin_workspace_actor();items jsonb;
begin
 if p_limit is null or p_limit not between 1 and 25 then raise exception 'Invalid page' using errcode='22023';end if;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.id),'[]'::jsonb) into items from (
 select p.id,p.display_name as name,j.handle,p.bio,p.city,p.region,p.industry,
 case when p.deactivated_at is null then 'active' else 'draft' end as status,m.role,m.state,m.revision as membership_revision,w.profile_revision
 from private.jobin_workspace_members m join private.jobin_workspaces w on w.id=m.workspace_id
 join public.profiles p on p.id=w.id join public.jcard_profiles j on j.profile_id=p.id
 where m.member_id=a and m.state='active' and w.kind='business' and p.identity_kind='business'
 and (p.deactivated_at is null or m.role in ('owner','admin'))
 and (p_after is null or p.id>p_after) order by p.id limit p_limit) q;
 return jsonb_build_object('items',items,'nextCursor',case when jsonb_array_length(items)=p_limit then items->(p_limit-1)->>'id' else null end);
end $fn$;

create function private.jobin_business_edit(p_company uuid,p_expected bigint,p_name text,p_handle text,p_bio text,p_city text,p_region text,p_industry text) returns bigint
language plpgsql security definer set search_path='' as $fn$
declare a uuid;p public.profiles;old_handle text;result bigint;
begin
 if p_company is null or p_expected is null or p_expected<1 or coalesce(char_length(btrim(p_name)),0) not between 1 and 100
 or not coalesce(p_handle ~ '^[a-z][a-z0-9_]{2,29}$',false)
 or p_bio is null or char_length(p_bio)>2000 or char_length(coalesce(p_city,''))>120
 or char_length(coalesce(p_region,''))>120 or char_length(coalesce(p_industry,''))>120
 then raise exception 'Invalid business profile' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));
 a:=private.jobin_business_owner_or_admin(p_company,false);
 select * into p from public.profiles where id=p_company for update;
 select handle into old_handle from public.jcard_profiles where profile_id=p_company;
 -- Published handle and industry stay stable until alias/transfer safeguards
 -- are integrated. Display name, bio and region remain editable.
 if p.deactivated_at is null and (p_handle is distinct from old_handle or nullif(btrim(p_industry),'') is distinct from p.industry)
 then raise exception 'Published handle and category require a separate change' using errcode='42501';end if;
 update private.jobin_workspaces set profile_revision=profile_revision+1 where id=p_company and profile_revision=p_expected returning profile_revision into result;
 if not found then raise exception 'Business profile changed' using errcode='40001';end if;
 update public.profiles set display_name=btrim(p_name),bio=btrim(p_bio),city=nullif(btrim(p_city),''),region=nullif(btrim(p_region),''),industry=nullif(btrim(p_industry),'') where id=p_company;
 update public.jcard_profiles set handle=p_handle where profile_id=p_company;
 update private.jobin_workspaces set name=btrim(p_name) where id=p_company;
 -- Keep legal_name independent of the public display name after creation.
 return result;
end $fn$;

create function private.jobin_business_publish(p_company uuid,p_expected bigint) returns bigint
language plpgsql security definer set search_path='' as $fn$
declare a uuid;result bigint;
begin
 if p_company is null or p_expected is null then raise exception 'Business unavailable' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));
 a:=private.jobin_business_owner_or_admin(p_company,true);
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

create function public.jobin_business_create(p_id uuid,p_name text,p_handle text) returns uuid language sql security invoker set search_path='' as $$select private.jobin_business_create($1,$2,$3)$$;
create function public.jobin_business_management_page(p_after uuid,p_limit integer) returns jsonb language sql stable security invoker set search_path='' as $$select private.jobin_business_management_page($1,$2)$$;
create function public.jobin_business_edit(p_company uuid,p_expected bigint,p_name text,p_handle text,p_bio text,p_city text,p_region text,p_industry text) returns bigint language sql security invoker set search_path='' as $$select private.jobin_business_edit($1,$2,$3,$4,$5,$6,$7,$8)$$;
create function public.jobin_business_publish(p_company uuid,p_expected bigint) returns bigint language sql security invoker set search_path='' as $$select private.jobin_business_publish($1,$2)$$;
revoke all on function private.jobin_business_create(uuid,text,text),
 public.jobin_business_create(uuid,text,text),
 private.jobin_business_management_page(uuid,integer),
 public.jobin_business_management_page(uuid,integer),
 private.jobin_business_edit(uuid,bigint,text,text,text,text,text,text),
 public.jobin_business_edit(uuid,bigint,text,text,text,text,text,text),
 private.jobin_business_publish(uuid,bigint),
 public.jobin_business_publish(uuid,bigint) from public,anon,authenticated,service_role;
grant execute on function private.jobin_business_create(uuid,text,text),
 public.jobin_business_create(uuid,text,text),
 private.jobin_business_management_page(uuid,integer),
 public.jobin_business_management_page(uuid,integer),
 private.jobin_business_edit(uuid,bigint,text,text,text,text,text,text),
 public.jobin_business_edit(uuid,bigint,text,text,text,text,text,text),
 private.jobin_business_publish(uuid,bigint),
 public.jobin_business_publish(uuid,bigint) to authenticated;
notify pgrst,'reload schema';
