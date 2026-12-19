-- IDENTITY-01 candidate. Requires the existing employer-links authorization
-- contract and canonical identity/workspace candidates. Apply atomically in disposable DB.
-- Existing employee/legacy company APIs keep their signatures and authorization.
do $preflight$
begin
 if to_regclass('public.jobin_employer_links') is null
 or to_regprocedure('jobeen_private.decide_employer(uuid,text)') is null
 or has_table_privilege('authenticated','public.jobin_employer_links','SELECT')
 or has_column_privilege('authenticated','public.jobin_employer_links','status','UPDATE')
 then raise exception 'Existing employer link authorization must be installed';end if;
end $preflight$;

-- Distinguish the human who made the decision from the company in the existing
-- record. Do not manufacture historical actor IDs for older decisions.
alter table public.jobin_employer_links
 add column decided_by_actor uuid references auth.users(id) on delete restrict,
 add column ended_by_actor uuid references auth.users(id) on delete restrict;
create index jobin_employer_company_page on public.jobin_employer_links(company_id,id);

create function private.jobin_company_employer_links(p_company uuid,p_after uuid,p_limit integer)
returns jsonb language plpgsql stable security definer set search_path='' as $fn$
declare a uuid:=private.jobin_workspace_require(p_company,'employment.manage');items jsonb;
begin
 if p_limit is null or p_limit not between 1 and 100 then raise exception 'Invalid page' using errcode='22023';end if;
 select coalesce(jsonb_agg(q.item order by q.id),'[]'::jsonb) into items from (
 select l.id,jsonb_build_object('id',l.id,'worker_id',l.worker_id,'company_id',l.company_id,
 'status',l.status,'name',p.display_name,'handle',j.handle,'worker_name',wp.display_name,'requested_at',l.requested_at) item
 from public.jobin_employer_links l
 join public.profiles p on p.id=l.company_id
 join public.jcard_profiles j on j.profile_id=l.company_id
 join public.profiles wp on wp.id=l.worker_id
 where l.company_id=p_company and (p_after is null or l.id>p_after)
 order by l.id limit p_limit) q;
 return jsonb_build_object('items',items,'nextCursor',case when jsonb_array_length(items)=p_limit then items->(p_limit-1)->>'id' else null end);
end $fn$;

create function private.jobin_company_decide_employer(p_company uuid,p_link uuid,p_decision text)
returns void language plpgsql security definer set search_path='' as $fn$
declare a uuid;
begin
 if p_company is null or p_link is null or p_decision is null or p_decision not in ('approved','rejected')
 then raise exception 'Solicitud no disponible.' using errcode='42501';end if;
 -- Membership changes and business operations serialize on the same scope.
 perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));
 a:=private.jobin_workspace_require(p_company,'employment.manage');
 update public.jobin_employer_links l set status=p_decision,decided_at=now(),decided_by_actor=a
 where l.id=p_link and l.company_id=p_company and l.status='pending'
 and (p_decision='rejected' or (
  exists(select 1 from public.profiles p where p.id=l.worker_id and p.login_user_id=p.id and p.account_type='personal' and p.deactivated_at is null)
  and not private.is_blocked(l.company_id,l.worker_id) and not private.is_blocked(a,l.worker_id)
 ));
 if not found then raise exception 'Solicitud no disponible.' using errcode='42501';end if;
end $fn$;

create function private.jobin_company_end_employer(p_company uuid,p_link uuid)
returns void language plpgsql security definer set search_path='' as $fn$
declare a uuid;
begin
 if p_company is null or p_link is null then raise exception 'Vínculo no disponible.' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));
 a:=private.jobin_workspace_require(p_company,'employment.manage');
 update public.jobin_employer_links l set status=case when l.status='pending' then 'withdrawn' else 'ended' end,
 ended_at=now(),ended_by_actor=a
 where l.id=p_link and l.company_id=p_company and l.status in ('pending','approved');
 if not found then raise exception 'Vínculo no disponible.' using errcode='42501';end if;
end $fn$;

create function public.jobin_company_employer_links(p_company uuid,p_after uuid,p_limit integer)
returns jsonb language sql stable security invoker set search_path='' as $$select private.jobin_company_employer_links($1,$2,$3)$$;
create function public.jobin_company_decide_employer(p_company uuid,p_link uuid,p_decision text)
returns void language sql security invoker set search_path='' as $$select private.jobin_company_decide_employer($1,$2,$3)$$;
create function public.jobin_company_end_employer(p_company uuid,p_link uuid)
returns void language sql security invoker set search_path='' as $$select private.jobin_company_end_employer($1,$2)$$;
revoke all on function private.jobin_company_employer_links(uuid,uuid,integer),private.jobin_company_decide_employer(uuid,uuid,text),private.jobin_company_end_employer(uuid,uuid),
 public.jobin_company_employer_links(uuid,uuid,integer),public.jobin_company_decide_employer(uuid,uuid,text),public.jobin_company_end_employer(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function private.jobin_company_employer_links(uuid,uuid,integer),private.jobin_company_decide_employer(uuid,uuid,text),private.jobin_company_end_employer(uuid,uuid),
 public.jobin_company_employer_links(uuid,uuid,integer),public.jobin_company_decide_employer(uuid,uuid,text),public.jobin_company_end_employer(uuid,uuid) to authenticated;
notify pgrst,'reload schema';
