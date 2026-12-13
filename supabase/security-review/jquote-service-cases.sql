-- JQ-F03 private storage candidate. Requires JQ-F01 actor.
-- No public RPC or authenticated execute grants until eligibility/origin review and approval.
create table private.jobin_service_cases(
 id uuid primary key default gen_random_uuid(),
 requester_id uuid not null references public.profiles(id) on delete restrict,
 recipient_id uuid not null references public.profiles(id) on delete restrict,
 creation_operation uuid not null,
 request jsonb not null,
 status text not null default 'new' check(status in ('new','information','review','cancelled')),
 revision bigint not null default 1 check(revision between 1 and 9007199254740991),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(requester_id,creation_operation),
 check(requester_id<>recipient_id)
);
create index jobin_service_cases_requester on private.jobin_service_cases(requester_id,id);
create index jobin_service_cases_recipient on private.jobin_service_cases(recipient_id,id);
-- Bound rate-limit reads to the recent request window and sender.
create index jobin_service_cases_sender_time on private.jobin_service_cases(requester_id,created_at desc);
create index jobin_service_cases_pair_time on private.jobin_service_cases(requester_id,recipient_id,created_at desc);
alter table private.jobin_service_cases enable row level security;
revoke all on private.jobin_service_cases from public,anon,authenticated,service_role;
create table private.jobin_service_case_history(
 case_id uuid not null references private.jobin_service_cases(id) on delete cascade,
 revision bigint not null,
 actor_id uuid not null references public.profiles(id) on delete restrict,
 operation_id uuid not null,
 action text not null,
 status text not null,
 created_at timestamptz not null default now(),
 primary key(case_id,revision),
 unique(case_id,actor_id,operation_id)
);
alter table private.jobin_service_case_history enable row level security;
revoke all on private.jobin_service_case_history from public,anon,authenticated,service_role;

-- Explicit reception consent, distinct from catalog publication, professional mode,
-- marketing consent and permission to access an existing case.
create table private.jobin_service_request_preferences(
 profile_id uuid primary key references public.profiles(id) on delete cascade,
 receiving_enabled boolean not null default false,
 updated_at timestamptz not null default now()
);
alter table private.jobin_service_request_preferences enable row level security;
revoke all on private.jobin_service_request_preferences from public,anon,authenticated,service_role;

create function private.jobin_service_provider_eligible(target uuid) returns boolean
language sql stable security definer set search_path='' as $fn$
 select exists(select 1 from public.profiles p where p.id=target and p.deactivated_at is null and
 ((p.account_type='personal' and exists(select 1 from public.account_preferences f where f.profile_id=p.id and f.professional_mode))
 or (p.account_type='company' and exists(select 1 from public.organizations o where o.profile_id=p.id))));
$fn$;
revoke all on function private.jobin_service_provider_eligible(uuid) from public,anon,authenticated,service_role;
create function private.jobin_service_receiving_read() returns boolean
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=private.jobin_quote_draft_actor();
begin
 return coalesce((select p.receiving_enabled from private.jobin_service_request_preferences p where p.profile_id=actor),false)
 and private.jobin_service_provider_eligible(actor);
end $fn$;
revoke all on function private.jobin_service_receiving_read() from public,anon,authenticated,service_role;
create function private.jobin_service_receiving_set(enabled boolean) returns boolean
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=private.jobin_quote_draft_actor();
begin
 if enabled is null then raise exception 'Invalid receiving preference' using errcode='22023';end if;
 if enabled and not private.jobin_service_provider_eligible(actor) then raise exception 'Receiving unavailable' using errcode='42501';end if;
 insert into private.jobin_service_request_preferences(profile_id,receiving_enabled) values(actor,enabled)
 on conflict(profile_id) do update set receiving_enabled=excluded.receiving_enabled,updated_at=now();
 return enabled;
end $fn$;
revoke all on function private.jobin_service_receiving_set(boolean) from public,anon,authenticated,service_role;

-- A block in either direction or deactivated counterparty denies all candidate access.
create function private.jobin_service_case_pair_ok(a uuid,b uuid) returns boolean
language sql stable security definer set search_path='' as $fn$
 select a is not null and b is not null and a<>b
 and exists(select 1 from public.profiles p where p.id=a and p.deactivated_at is null)
 and exists(select 1 from public.profiles p where p.id=b and p.deactivated_at is null)
 and not exists(select 1 from public.blocks x where (x.blocker_id=a and x.blocked_id=b) or (x.blocker_id=b and x.blocked_id=a));
$fn$;
revoke all on function private.jobin_service_case_pair_ok(uuid,uuid) from public,anon,authenticated,service_role;

create function private.jobin_service_case_json(c private.jobin_service_cases) returns jsonb
language sql stable set search_path='' as $fn$
 select jsonb_build_object('id',c.id,'revision',c.revision,'requesterId',c.requester_id,'request',c.request,
 'status',c.status,'createdAt',c.created_at,'updatedAt',c.updated_at);
$fn$;
revoke all on function private.jobin_service_case_json(private.jobin_service_cases) from public,anon,authenticated,service_role;

create function private.jobin_service_case_create(op uuid,payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=private.jobin_quote_draft_actor(); recipient uuid; c private.jobin_service_cases%rowtype; field text;
 receiving boolean; observed_at timestamptz;
begin
 if op is null or op='00000000-0000-0000-0000-000000000000'::uuid
 or jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>16384
 or not(payload ?& array['recipientId','kind','source','description','area','availability'])
 or payload-array['recipientId','kind','source','description','area','availability']<>'{}'::jsonb
 then raise exception 'Invalid request' using errcode='22023';end if;
 if jsonb_typeof(payload->'recipientId') is distinct from 'string' or payload->>'recipientId'!~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 or jsonb_typeof(payload->'kind') is distinct from 'string' or payload->>'kind' not in ('repair','replacement','maintenance','other')
 or jsonb_typeof(payload->'source') is distinct from 'string' or payload->>'source' not in ('panel','inbox')
 then raise exception 'Invalid request context' using errcode='22023';end if;
 -- Live/conversation require verified context IDs in a future contract, not a client label.
 foreach field in array array['description','area','availability'] loop
  if jsonb_typeof(payload->field) is distinct from 'string'
  or char_length(payload->>field)>(case when field='description' then 1000 else 100 end)
  then raise exception 'Invalid request text' using errcode='22023';end if;
 end loop;
 if btrim(payload->>'description')='' then raise exception 'Description required' using errcode='22023';end if;
 recipient:=(payload->>'recipientId')::uuid;
 perform pg_advisory_xact_lock(hashtextextended('jobin_service_case:'||actor::text,0));
 perform private.jobin_quote_draft_actor();
 if not private.jobin_service_case_pair_ok(actor,recipient)
 then raise exception 'Recipient unavailable' using errcode='42501';end if;
 -- Retry an existing creation without consuming a second quota. Revocation of
 -- receiving consent stops new cases, not reads of previously authorized cases.
 select * into c from private.jobin_service_cases x where x.requester_id=actor and x.creation_operation=op;
 if found then
  if c.request<>payload then raise exception 'Operation reused' using errcode='22023';end if;
  if c.revision<>1 then raise exception 'Case revision conflict' using errcode='40001';end if;
  return private.jobin_service_case_json(c);
 end if;
 -- Serialize reception consent with the preference update. Absent row means off.
 select p.receiving_enabled into receiving from private.jobin_service_request_preferences p
 where p.profile_id=recipient for share;
 if not coalesce(receiving,false) or not private.jobin_service_provider_eligible(recipient)
 or not private.jobin_service_case_pair_ok(actor,recipient)
 then raise exception 'Recipient unavailable' using errcode='42501';end if;
 -- Proposed pilot defaults, not yet an approved commercial policy.
 -- Count accepted creations even when cancelled; sender lock serializes checks.
 -- No extra history rows or counters for rejected submissions.
 observed_at:=clock_timestamp();
 if (select count(*) from private.jobin_service_cases x where x.requester_id=actor
 and x.created_at>observed_at-interval '1 hour')>=5
 or (select count(*) from private.jobin_service_cases x where x.requester_id=actor
 and x.created_at>observed_at-interval '24 hours')>=20
 or (select count(*) from private.jobin_service_cases x where x.requester_id=actor and x.recipient_id=recipient
 and x.created_at>observed_at-interval '24 hours')>=2
 then raise exception 'Request limit reached' using errcode='P0001';end if;
 insert into private.jobin_service_cases(requester_id,recipient_id,creation_operation,request,created_at,updated_at)
 values(actor,recipient,op,payload,observed_at,observed_at) returning * into c;
 insert into private.jobin_service_case_history(case_id,revision,actor_id,operation_id,action,status)
 values(c.id,1,actor,op,'create','new');
 return private.jobin_service_case_json(c);
end $fn$;
revoke all on function private.jobin_service_case_create(uuid,jsonb) from public,anon,authenticated,service_role;

create function private.jobin_service_case_read(target uuid) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=private.jobin_quote_draft_actor(); c private.jobin_service_cases%rowtype;
begin
 select * into c from private.jobin_service_cases x where x.id=target and actor in (x.requester_id,x.recipient_id)
 and private.jobin_service_case_pair_ok(x.requester_id,x.recipient_id);
 if not found then return null;end if;
 return private.jobin_service_case_json(c);
end $fn$;
revoke all on function private.jobin_service_case_read(uuid) from public,anon,authenticated,service_role;

create function private.jobin_service_case_list(filter_name text,after_id uuid,page_size integer) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=private.jobin_quote_draft_actor();
begin
 if filter_name is null or filter_name not in ('all','new','active','closed') or page_size is null or page_size not between 1 and 50
 then raise exception 'Invalid case list' using errcode='22023';end if;
 return coalesce((select jsonb_agg(q.summary order by q.id) from
 (select x.id,jsonb_build_object('id',x.id,'revision',x.revision,'status',x.status,'createdAt',x.created_at,
 'updatedAt',x.updated_at,'kind',x.request->>'kind','role',case when actor=x.requester_id then 'requester' else 'recipient' end,
 'counterpartyId',case when actor=x.requester_id then x.recipient_id else x.requester_id end) summary
 from private.jobin_service_cases x where actor in (x.requester_id,x.recipient_id) and (after_id is null or x.id>after_id)
 and (filter_name='all' or (filter_name='new' and x.status='new') or (filter_name='active' and x.status in ('information','review')) or (filter_name='closed' and x.status='cancelled'))
 and private.jobin_service_case_pair_ok(x.requester_id,x.recipient_id)
 order by x.id limit page_size) q),'[]'::jsonb);
end $fn$;
revoke all on function private.jobin_service_case_list(text,uuid,integer) from public,anon,authenticated,service_role;

create function private.jobin_service_case_transition(target uuid,expected bigint,op uuid,action_name text) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=private.jobin_quote_draft_actor(); c private.jobin_service_cases%rowtype;
 prior private.jobin_service_case_history%rowtype; next_status text;
begin
 if target is null or expected is null or expected<1 or expected>=9007199254740991 or op is null
 or op='00000000-0000-0000-0000-000000000000'::uuid
 or action_name is null or action_name not in ('begin_review','request_information','cancel')
 then raise exception 'Invalid case action' using errcode='22023';end if;
 -- provide_information stays closed until authorized content is linked.
 select * into c from private.jobin_service_cases x where x.id=target and actor in (x.requester_id,x.recipient_id) for update;
 if not found then raise exception 'Case unavailable' using errcode='42501';end if;
 perform private.jobin_quote_draft_actor();
 if not private.jobin_service_case_pair_ok(c.requester_id,c.recipient_id) then raise exception 'Case unavailable' using errcode='42501';end if;
 select * into prior from private.jobin_service_case_history x where x.case_id=target and x.actor_id=actor and x.operation_id=op;
 if found then
  if prior.action<>action_name or prior.revision<>expected+1 then raise exception 'Operation reused' using errcode='22023';end if;
  if c.revision<>prior.revision then raise exception 'Case revision conflict' using errcode='40001';end if;
  return private.jobin_service_case_json(c);
 end if;
 if c.revision<>expected then raise exception 'Case revision conflict' using errcode='40001';end if;
 if action_name='begin_review' and actor=c.recipient_id and c.status='new' then next_status:='review';
 elsif action_name='request_information' and actor=c.recipient_id and c.status in ('new','review') then next_status:='information';
 elsif action_name='cancel' and actor=c.requester_id and c.status in ('new','information','review') then next_status:='cancelled';
 else raise exception 'Action unavailable' using errcode='42501';end if;
 update private.jobin_service_cases x set status=next_status,revision=x.revision+1,updated_at=greatest(x.updated_at,clock_timestamp())
 where x.id=target returning * into c;
 insert into private.jobin_service_case_history(case_id,revision,actor_id,operation_id,action,status)
 values(c.id,c.revision,actor,op,action_name,next_status);
 return private.jobin_service_case_json(c);
end $fn$;
revoke all on function private.jobin_service_case_transition(uuid,bigint,uuid,text) from public,anon,authenticated,service_role;
