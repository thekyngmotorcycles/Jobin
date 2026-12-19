-- Candidate only. Apply after identity-business-01 and identity-employer-links-01.
-- Verified employment is distinct from a simple approved employer link.
-- Preserve employment_records, append-only employment_events and automatic seals.
create or replace function public.jobin_claim_employment(company uuid,title text,start_date date) returns uuid
 language plpgsql security definer set search_path='' as $$
 declare result uuid;
 begin
 if not exists(select 1 from public.profiles where id=auth.uid() and login_user_id=id and account_type='personal' and deactivated_at is null) then raise exception 'Personal account required'; end if;
 if not exists(select 1 from public.companies c join public.profiles p on p.id=c.profile_id where c.profile_id=company and p.deactivated_at is null)
 or company=auth.uid() or private.is_blocked(company,auth.uid()) then raise exception 'Company unavailable' using errcode='42501'; end if;
 insert into public.employment_records(company_id,worker_id,job_title,started_on,worker_consented_at)
 values(company,auth.uid(),title,start_date,now()) returning id into result;
 return result; end $$;

create function private.jobin_company_verified_employment(p_company uuid,p_after uuid,p_limit integer)
returns jsonb language plpgsql stable security definer set search_path='' as $fn$
declare a uuid:=private.jobin_workspace_require(p_company,'employment.manage'); items jsonb;
begin
 if p_limit is null or p_limit not between 1 and 100 then raise exception 'Invalid page' using errcode='22023';end if;
 select coalesce(jsonb_agg(q.item order by q.id),'[]'::jsonb) into items from (
 select e.id,jsonb_build_object('id',e.id,'company_id',e.company_id,'worker_id',e.worker_id,
 'job_title',e.job_title,'worker_name',p.display_name,'started_on',e.started_on,'ended_on',e.ended_on,
 'worker_consented_at',e.worker_consented_at,'company_approved_at',e.company_approved_at,
 'can_represent',coalesce(r.can_represent,false) and e.ended_on is null and exists(
 select 1 from public.organization_scopes s where s.organization_id=e.company_id and s.active)) item
 from public.employment_records e join public.profiles p on p.id=e.worker_id
 left join public.organization_representatives r on r.employment_id=e.id
 where e.company_id=p_company and (p_after is null or e.id>p_after)
 order by e.id limit p_limit) q;
 return jsonb_build_object('items',items,'nextCursor',case when jsonb_array_length(items)=p_limit then items->(p_limit-1)->>'id' else null end);
end $fn$;
create index jobin_verified_employment_company_page on public.employment_records(company_id,id);

create function private.jobin_company_approve_employment(p_company uuid,p_record uuid)
returns void language plpgsql security definer set search_path='' as $fn$
declare a uuid;
begin
 if p_company is null or p_record is null then raise exception 'Employment unavailable' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));
 a:=private.jobin_workspace_require(p_company,'employment.manage');
 if not private.is_verified_company(p_company) then raise exception 'Verified company required' using errcode='42501';end if;
 update public.employment_records e set company_approved_at=now()
 where e.id=p_record and e.company_id=p_company and e.worker_id<>a and e.worker_consented_at is not null
 and e.company_approved_at is null and e.ended_on is null
 and exists(select 1 from public.profiles p where p.id=e.worker_id and p.login_user_id=p.id and p.deactivated_at is null)
 and not private.is_blocked(p_company,e.worker_id) and not private.is_blocked(a,e.worker_id);
 if not found then raise exception 'Employment request not eligible' using errcode='42501';end if;
end $fn$;

create function private.jobin_company_end_employment(p_company uuid,p_record uuid,p_end_date date)
returns void language plpgsql security definer set search_path='' as $fn$
declare a uuid;
begin
 if p_company is null or p_record is null or p_end_date is null or p_end_date>current_date then raise exception 'Invalid employment end' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));
 a:=private.jobin_workspace_require(p_company,'employment.manage');
 update public.employment_records e set ended_on=p_end_date
 where e.id=p_record and e.company_id=p_company and e.ended_on is null and p_end_date>=e.started_on;
 if not found then raise exception 'Employment record not eligible' using errcode='42501';end if;
 -- Existing trigger revokes company-origin seals and representation.
end $fn$;

-- Preserve organization identity as issuer and distinguish the human decision.
alter table public.organization_representatives add column approved_by_actor uuid references auth.users(id) on delete restrict;
create function private.jobin_company_set_representative(p_company uuid,p_record uuid,p_approved boolean)
returns void language plpgsql security definer set search_path='' as $fn$
declare a uuid; worker uuid;
begin
 if p_company is null or p_record is null or p_approved is null then raise exception 'Representation unavailable' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));
 a:=private.jobin_workspace_require(p_company,'employment.manage');
 select e.worker_id into worker from public.employment_records e
 where e.id=p_record and e.company_id=p_company and e.ended_on is null
 and e.worker_consented_at is not null and e.company_approved_at is not null for update;
 if not found then raise exception 'Employment unavailable' using errcode='42501';end if;
 if p_approved and (worker=a or not private.is_verified_company(p_company)
 or not exists(select 1 from public.organization_scopes s where s.organization_id=p_company and s.active)
 or not exists(select 1 from public.profiles p where p.id=worker and p.login_user_id=p.id and p.deactivated_at is null)
 or private.is_blocked(p_company,worker) or private.is_blocked(a,worker))
 then raise exception 'Only an authorized verified employer may grant representation' using errcode='42501';end if;
 insert into public.organization_representatives(employment_id,approved_by,can_represent,approved_by_actor)
 values(p_record,p_company,p_approved,a)
 on conflict(employment_id) do update set can_represent=excluded.can_represent,approved_at=now(),approved_by_actor=a;
end $fn$;

-- New company audit actors are private. Historical account policy is preserved.
-- The worker can read their own employment events; admins use scoped endpoints.
create function private.jobin_employment_event_visible(p_record uuid)
returns boolean language sql stable security definer set search_path='' as $fn$
 select exists(select 1 from public.employment_records e join public.profiles p on p.id=e.company_id
 where e.id=p_record and (p.identity_kind='account' or e.worker_id=(select auth.uid())))
$fn$;
revoke all on function private.jobin_employment_event_visible(uuid) from public,anon,authenticated,service_role;
grant execute on function private.jobin_employment_event_visible(uuid) to authenticated,anon;
create policy jobin_canonical_employment_event_boundary on public.employment_events as restrictive for select to anon,authenticated
 using(private.jobin_employment_event_visible(record_id));

-- Preserve credential/JAdmin authority; a company's delegated administrator
-- must never review that company's credential. This does not replace existing
-- reviewer, MFA, documentation or scope checks. Legacy personal requests unchanged.
create function private.jobin_company_credential_conflict() returns trigger
language plpgsql security definer set search_path='' as $fn$
begin
 if new.status is distinct from old.status and new.status in ('approved','rejected')
 and old.request_kind='organization'
 and exists(select 1 from public.profiles p where p.id=old.owner_id and p.identity_kind='business')
 and exists(select 1 from private.jobin_workspace_members m where m.workspace_id=old.owner_id
 and m.member_id=new.reviewed_by and m.state='active' and m.role in ('owner','admin'))
 then raise exception 'Independent credential review required' using errcode='42501';end if;
 return new;
end $fn$;
revoke all on function private.jobin_company_credential_conflict() from public,anon,authenticated,service_role;
create trigger jobin_company_credential_conflict before update on public.credential_requests
 for each row execute function private.jobin_company_credential_conflict();

create function public.jobin_company_verified_employment(p_company uuid,p_after uuid,p_limit integer)
returns jsonb language sql stable security invoker set search_path='' as $$select private.jobin_company_verified_employment($1,$2,$3)$$;
create function public.jobin_company_approve_employment(p_company uuid,p_record uuid)
returns void language sql security invoker set search_path='' as $$select private.jobin_company_approve_employment($1,$2)$$;
create function public.jobin_company_end_employment(p_company uuid,p_record uuid,p_end_date date)
returns void language sql security invoker set search_path='' as $$select private.jobin_company_end_employment($1,$2,$3)$$;
create function public.jobin_company_set_representative(p_company uuid,p_record uuid,p_approved boolean)
returns void language sql security invoker set search_path='' as $$select private.jobin_company_set_representative($1,$2,$3)$$;
revoke all on function private.jobin_company_verified_employment(uuid,uuid,integer),private.jobin_company_approve_employment(uuid,uuid),
 private.jobin_company_end_employment(uuid,uuid,date),private.jobin_company_set_representative(uuid,uuid,boolean),
 public.jobin_company_verified_employment(uuid,uuid,integer),public.jobin_company_approve_employment(uuid,uuid),
 public.jobin_company_end_employment(uuid,uuid,date),public.jobin_company_set_representative(uuid,uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function private.jobin_company_verified_employment(uuid,uuid,integer),private.jobin_company_approve_employment(uuid,uuid),
 private.jobin_company_end_employment(uuid,uuid,date),private.jobin_company_set_representative(uuid,uuid,boolean),
 public.jobin_company_verified_employment(uuid,uuid,integer),public.jobin_company_approve_employment(uuid,uuid),
 public.jobin_company_end_employment(uuid,uuid,date),public.jobin_company_set_representative(uuid,uuid,boolean) to authenticated;
notify pgrst,'reload schema';
