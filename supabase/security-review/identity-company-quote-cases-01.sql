-- Candidate: scoped company JQuote reception/case management. Apply only
-- after identity and installed JQuote contracts. No new case/draft store.
-- Empty allowlist prevents premature reception before full quote sending works.
create table private.jobin_company_quote_case_pilot(
 company_id uuid primary key references public.companies(profile_id) on delete restrict
);
alter table private.jobin_company_quote_case_pilot enable row level security;
revoke all on private.jobin_company_quote_case_pilot from public,anon,authenticated,service_role;

create function private.jobin_company_quote_actor(p_company uuid) returns uuid
language plpgsql stable security definer set search_path='' as $fn$
declare a uuid:=private.jobin_quote_draft_actor();
begin
 if p_company is null or not exists(select 1 from private.jobin_company_quote_case_pilot where company_id=p_company)
 or not private.jobin_jquote_rollout_permits(p_company)
 or not exists(select 1 from public.profiles where id=p_company and identity_kind='business' and deactivated_at is null)
 then raise exception 'Company quote unavailable' using errcode='42501';end if;
 if private.jobin_workspace_require(p_company,'commercial.manage')<>a then raise exception 'Company quote unavailable' using errcode='42501';end if;
 return a;
end $fn$;
revoke all on function private.jobin_company_quote_actor(uuid) from public,anon,authenticated,service_role;

-- The original customer request path still enforces its existing validation,
-- consent, participant rollout and rate limits. Only canonical companies
-- additionally require the separate pilot; legacy eligibility is unchanged.
create or replace function private.jobin_service_provider_eligible(target uuid) returns boolean
language sql stable security definer set search_path='' as $fn$
 select exists(select 1 from public.profiles p where p.id=target and p.deactivated_at is null and
 ((p.account_type='personal' and exists(select 1 from public.account_preferences f where f.profile_id=p.id and f.professional_mode))
 or (p.account_type='company' and exists(select 1 from public.organizations o where o.profile_id=p.id)))
 and (p.identity_kind='account' or exists(select 1 from private.jobin_company_quote_case_pilot g where g.company_id=p.id)));
$fn$;

create function private.jobin_company_quote_available(p_company uuid) returns boolean
language plpgsql stable security definer set search_path='' as $fn$
begin
 perform private.jobin_company_quote_actor(p_company);return true;
 exception when insufficient_privilege then return false;
end $fn$;
create function private.jobin_company_quote_receiving(p_company uuid,p_enabled boolean default null) returns boolean
language plpgsql security definer set search_path='' as $fn$
declare a uuid;
begin
 if p_company is null then raise exception 'Company quote unavailable' using errcode='42501';end if;
 if p_enabled is not null then perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));end if;
 a:=private.jobin_company_quote_actor(p_company);
 if p_enabled is not null then
  insert into private.jobin_service_request_preferences(profile_id,receiving_enabled) values(p_company,p_enabled)
  on conflict(profile_id) do update set receiving_enabled=excluded.receiving_enabled,updated_at=now();
 end if;
 return coalesce((select p.receiving_enabled from private.jobin_service_request_preferences p where p.profile_id=p_company),false);
end $fn$;
create function private.jobin_company_quote_case_read(p_company uuid,p_case uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $fn$
declare a uuid:=private.jobin_company_quote_actor(p_company);c private.jobin_service_cases;
begin
 select * into c from private.jobin_service_cases x where x.id=p_case and x.recipient_id=p_company and x.requester_id<>a
 and private.jobin_service_case_pair_ok(x.requester_id,x.recipient_id);
 if not found then return null;end if;
 return private.jobin_service_case_json(c);
end $fn$;
create function private.jobin_company_quote_case_list(p_company uuid,p_filter text,p_after uuid,p_limit integer) returns jsonb
language plpgsql stable security definer set search_path='' as $fn$
declare a uuid:=private.jobin_company_quote_actor(p_company);
begin
 if p_filter is null or p_filter not in ('all','new','active','closed') or p_limit is null or p_limit not between 1 and 50
 then raise exception 'Invalid case list' using errcode='22023';end if;
 return coalesce((select jsonb_agg(q.summary order by q.id) from (
 select x.id,jsonb_build_object('id',x.id,'revision',x.revision,'status',x.status,'createdAt',x.created_at,
 'updatedAt',x.updated_at,'kind',x.request->>'kind','role','recipient','counterpartyId',x.requester_id) summary
 from private.jobin_service_cases x where x.recipient_id=p_company and x.requester_id<>a
 and (p_after is null or x.id>p_after)
 and (p_filter='all' or (p_filter='new' and x.status='new') or (p_filter='active' and x.status in ('information','review','sent'))
 or (p_filter='closed' and x.status in ('accepted','rejected','expired','cancelled')))
 and private.jobin_service_case_pair_ok(x.requester_id,x.recipient_id)
 order by x.id limit p_limit) q),'[]'::jsonb);
end $fn$;

-- One transition implementation for personal and company recipients. The
-- effective participant is distinct from the human actor recorded in history.
create function private.jobin_service_case_transition_as(p_company uuid,target uuid,expected bigint,op uuid,action_name text) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=private.jobin_quote_draft_actor(); effective uuid:=actor; c private.jobin_service_cases%rowtype;
 prior private.jobin_service_case_history%rowtype; next_status text;
begin
 if target is null or expected is null or expected<1 or expected>=9007199254740991 or op is null
 or op='00000000-0000-0000-0000-000000000000'::uuid
 or action_name is null or action_name not in ('begin_review','request_information','cancel')
 then raise exception 'Invalid case action' using errcode='22023';end if;
 if p_company is not null then
  perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));
  actor:=private.jobin_company_quote_actor(p_company);
  effective:=p_company;
  if action_name='cancel' then raise exception 'Action unavailable' using errcode='42501';end if;
 end if;
 -- provide_information stays closed until authorized content is linked.
 select * into c from private.jobin_service_cases x where x.id=target and effective in (x.requester_id,x.recipient_id)
 and (p_company is null or (x.recipient_id=p_company and x.requester_id<>actor)) for update;
 if not found then raise exception 'Case unavailable' using errcode='42501';end if;
 if p_company is null then perform private.jobin_quote_draft_actor();else perform private.jobin_company_quote_actor(p_company);end if;
 if not private.jobin_service_case_pair_ok(c.requester_id,c.recipient_id) then raise exception 'Case unavailable' using errcode='42501';end if;
 select * into prior from private.jobin_service_case_history x where x.case_id=target and x.actor_id=actor and x.operation_id=op;
 if found then
  if prior.action<>action_name or prior.revision<>expected+1 then raise exception 'Operation reused' using errcode='22023';end if;
  if c.revision<>prior.revision then raise exception 'Case revision conflict' using errcode='40001';end if;
  return private.jobin_service_case_json(c);
 end if;
 if c.revision<>expected then raise exception 'Case revision conflict' using errcode='40001';end if;
 if action_name='begin_review' and effective=c.recipient_id and c.status='new' then next_status:='review';
 elsif action_name='request_information' and effective=c.recipient_id and c.status in ('new','review') then next_status:='information';
 elsif action_name='cancel' and effective=c.requester_id and c.status in ('new','information','review') then next_status:='cancelled';
 else raise exception 'Action unavailable' using errcode='42501';end if;
 update private.jobin_service_cases x set status=next_status,revision=x.revision+1,updated_at=greatest(x.updated_at,clock_timestamp())
 where x.id=target returning * into c;
 insert into private.jobin_service_case_history(case_id,revision,actor_id,operation_id,action,status)
 values(c.id,c.revision,actor,op,action_name,next_status);
 return private.jobin_service_case_json(c);
end $fn$;
revoke all on function private.jobin_service_case_transition_as(uuid,uuid,bigint,uuid,text) from public,anon,authenticated,service_role;
create or replace function private.jobin_service_case_transition(target uuid,expected bigint,op uuid,action_name text) returns jsonb
language sql security definer set search_path='' as $fn$
 select private.jobin_service_case_transition_as(null,$1,$2,$3,$4)
$fn$;
create function private.jobin_company_quote_case_transition(p_company uuid,p_case uuid,p_expected bigint,p_op uuid,p_action text) returns jsonb
language plpgsql security definer set search_path='' as $fn$
begin
 if p_company is null then raise exception 'Company quote unavailable' using errcode='42501';end if;
 return private.jobin_service_case_transition_as(p_company,p_case,p_expected,p_op,p_action);
end $fn$;

create function public.jobin_company_quote_available(p_company uuid) returns boolean language sql security invoker set search_path='' as $api$select private.jobin_company_quote_available($1)$api$;
create function public.jobin_company_quote_receiving(p_company uuid,p_enabled boolean default null) returns boolean language sql security invoker set search_path='' as $api$select private.jobin_company_quote_receiving($1,$2)$api$;
create function public.jobin_company_quote_case_read(p_company uuid,p_case uuid) returns jsonb language sql security invoker set search_path='' as $api$select private.jobin_company_quote_case_read($1,$2)$api$;
create function public.jobin_company_quote_case_list(p_company uuid,p_filter text,p_after uuid,p_limit integer) returns jsonb language sql security invoker set search_path='' as $api$select private.jobin_company_quote_case_list($1,$2,$3,$4)$api$;
create function public.jobin_company_quote_case_transition(p_company uuid,p_case uuid,p_expected bigint,p_op uuid,p_action text) returns jsonb language sql security invoker set search_path='' as $api$select private.jobin_company_quote_case_transition($1,$2,$3,$4,$5)$api$;
revoke all on function private.jobin_company_quote_available(uuid),
 public.jobin_company_quote_available(uuid),
 private.jobin_company_quote_receiving(uuid,boolean),
 public.jobin_company_quote_receiving(uuid,boolean),
 private.jobin_company_quote_case_read(uuid,uuid),
 public.jobin_company_quote_case_read(uuid,uuid),
 private.jobin_company_quote_case_list(uuid,text,uuid,integer),
 public.jobin_company_quote_case_list(uuid,text,uuid,integer),
 private.jobin_company_quote_case_transition(uuid,uuid,bigint,uuid,text),
 public.jobin_company_quote_case_transition(uuid,uuid,bigint,uuid,text) from public,anon,authenticated,service_role;
grant execute on function private.jobin_company_quote_available(uuid),
 public.jobin_company_quote_available(uuid),
 private.jobin_company_quote_receiving(uuid,boolean),
 public.jobin_company_quote_receiving(uuid,boolean),
 private.jobin_company_quote_case_read(uuid,uuid),
 public.jobin_company_quote_case_read(uuid,uuid),
 private.jobin_company_quote_case_list(uuid,text,uuid,integer),
 public.jobin_company_quote_case_list(uuid,text,uuid,integer),
 private.jobin_company_quote_case_transition(uuid,uuid,bigint,uuid,text),
 public.jobin_company_quote_case_transition(uuid,uuid,bigint,uuid,text) to authenticated;
notify pgrst,'reload schema';
