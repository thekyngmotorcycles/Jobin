-- Candidate: independent company profile and explicit personal-card association.
-- No duplicate company data; a display choice is never an operating permission.
-- Legacy personal and legacy business cards, handles and QR routes unchanged.
create table private.jobin_personal_business_card_preferences(
 person_id uuid not null references auth.users(id) on delete restrict,
 company_id uuid not null references public.companies(profile_id) on delete restrict,
 public_link boolean not null default false,
 is_primary boolean not null default false,
 primary key(person_id,company_id)
);
create unique index jobin_personal_business_primary on private.jobin_personal_business_card_preferences(person_id) where is_primary;
alter table private.jobin_personal_business_card_preferences enable row level security;
revoke all on private.jobin_personal_business_card_preferences from public,anon,authenticated,service_role;

-- Only the current owner may attach a company to their personal card.
-- Being its administrator or salesperson does not make the association public.
create function private.jobin_personal_business_card_set(p_company uuid,p_public boolean,p_primary boolean) returns void
language plpgsql security definer set search_path='' as $fn$
declare a uuid:=private.jobin_workspace_actor();
begin
 if p_company is null or p_public is null or p_primary is null then raise exception 'Invalid card preference' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_personal_business_cards:'||a::text,0));
 perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));
 perform private.jobin_workspace_require(p_company,'members.manage');
 if not exists(select 1 from public.profiles p where p.id=p_company and p.identity_kind='business' and p.deactivated_at is null)
 then raise exception 'Company unavailable' using errcode='42501';end if;
 if p_primary then
 update private.jobin_personal_business_card_preferences set is_primary=false where person_id=a and is_primary and company_id<>p_company;
 end if;
 insert into private.jobin_personal_business_card_preferences(person_id,company_id,public_link,is_primary)
 values(a,p_company,p_public,p_primary)
 on conflict(person_id,company_id) do update set public_link=excluded.public_link,is_primary=excluded.is_primary;
end $fn$;

-- Compact index only; load the chosen card separately. No owner's login,
-- membership list, private contacts or unverified rating is sent to visitors.
create function private.jobin_personal_business_cards(p_person uuid,p_after uuid,p_limit integer) returns jsonb
language plpgsql stable security definer set search_path='' as $fn$
declare a uuid:=private.jobin_jshop_human_actor();items jsonb;main uuid;
begin
 if p_person is null or p_limit is null or p_limit not between 1 and 25 then raise exception 'Invalid page' using errcode='22023';end if;
 if a=p_person then perform private.jobin_workspace_actor();end if;
 if not exists(select 1 from public.profiles p where p.id=p_person and p.identity_kind='account' and p.deactivated_at is null)
 or private.is_blocked(a,p_person) then return jsonb_build_object('items','[]'::jsonb,'nextCursor',null,'primaryId',null);end if;
 with visible as (
 select b.id,b.display_name as name,j.handle,b.industry as category,
 coalesce(pref.is_primary,false) as selected,coalesce(pref.public_link,false) as public_link
 from private.jobin_workspace_members m join private.jobin_workspaces w on w.id=m.workspace_id
 join public.profiles b on b.id=w.id join public.jcard_profiles j on j.profile_id=b.id
 left join private.jobin_personal_business_card_preferences pref on pref.person_id=m.member_id and pref.company_id=w.id
 where m.member_id=p_person and m.role='owner' and m.state='active' and w.kind='business'
 and b.identity_kind='business' and b.deactivated_at is null and not private.is_blocked(a,b.id)
 and (a=p_person or coalesce(pref.public_link,false))
 ), page as (
 select id,name,handle,category,case when a=p_person then public_link else true end as public_link from visible
 where p_after is null or id>p_after order by id limit p_limit
 )
 select coalesce((select jsonb_agg(to_jsonb(q) order by q.id) from page q),'[]'::jsonb),
 (select id from visible order by selected desc,id limit 1) into items,main;
 return jsonb_build_object('items',items,'primaryId',main,'nextCursor',case when jsonb_array_length(items)=p_limit then items->(p_limit-1)->>'id' else null end);
end $fn$;

-- Standalone company face reads canonical identity and public aggregates.
-- No personal availability, personal CV, manager contact or invented tenure.
-- Detailed card presentation / existing material engine integration is separate.
create function private.jobin_public_company_card(p_company uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $fn$
declare a uuid:=private.jobin_jshop_human_actor();result jsonb;
begin
 select jsonb_build_object('id',p.id,'name',p.display_name,'handle',j.handle,'category',p.industry,
 'bio',p.bio,'city',p.city,'region',p.region,'avatar',p.avatar_path,
 'licenseVerified',private.is_verified_company(p.id),'rating',r.average_rating,'reviewCount',coalesce(r.review_count,0),
 'followers',(select count(*) from public.profile_follows f where f.followed_id=p.id),
 'profileUrl','jobin://jcard?user='||p.id::text||'&card=business') into result
 from public.profiles p join public.companies c on c.profile_id=p.id join public.jcard_profiles j on j.profile_id=p.id
 left join public.profile_ratings r on r.subject_id=p.id
 where p.id=p_company and p.identity_kind='business' and p.deactivated_at is null
 and not private.is_blocked(a,p.id);
 return result;
end $fn$;

-- The current owner relationship is checked at read time. Stale preferences
-- after a future transfer cannot disclose a former owner's company.

create function public.jobin_personal_business_card_set(p_company uuid,p_public boolean,p_primary boolean) returns void language sql security invoker set search_path='' as $$select private.jobin_personal_business_card_set($1,$2,$3)$$;
create function public.jobin_personal_business_cards(p_person uuid,p_after uuid,p_limit integer) returns jsonb language sql stable security invoker set search_path='' as $$select private.jobin_personal_business_cards($1,$2,$3)$$;
create function public.jobin_public_company_card(p_company uuid) returns jsonb language sql stable security invoker set search_path='' as $$select private.jobin_public_company_card($1)$$;
revoke all on function private.jobin_personal_business_card_set(uuid,boolean,boolean),
 public.jobin_personal_business_card_set(uuid,boolean,boolean),
 private.jobin_personal_business_cards(uuid,uuid,integer),
 public.jobin_personal_business_cards(uuid,uuid,integer),
 private.jobin_public_company_card(uuid),
 public.jobin_public_company_card(uuid) from public,anon,authenticated,service_role;
grant execute on function private.jobin_personal_business_card_set(uuid,boolean,boolean),
 public.jobin_personal_business_card_set(uuid,boolean,boolean),
 private.jobin_personal_business_cards(uuid,uuid,integer),
 public.jobin_personal_business_cards(uuid,uuid,integer),
 private.jobin_public_company_card(uuid),
 public.jobin_public_company_card(uuid) to authenticated;
notify pgrst,'reload schema';
