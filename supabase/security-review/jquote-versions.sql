-- JQ-F04 candidate only. Load after F01/F03, never as an automatic hosted migration.
-- No authenticated EXECUTE grants or public wrappers.
alter table private.jobin_service_cases drop constraint jobin_service_cases_status_check;
alter table private.jobin_service_cases add constraint jobin_service_cases_status_check
 check(status in ('new','information','review','sent','accepted','rejected','expired','cancelled'));

create table private.jobin_quote_versions(
 id uuid primary key default gen_random_uuid(),
 case_id uuid not null references private.jobin_service_cases(id) on delete cascade,
 version bigint not null check(version between 1 and 9007199254740991),
 draft_id uuid not null, draft_revision bigint not null,
 send_operation uuid not null, send_case_revision bigint not null,
 customer jsonb not null,
 status text not null default 'sent' check(status in ('sent','accepted','rejected','expired','superseded')),
 sent_at timestamptz not null, expires_at timestamptz not null, decided_at timestamptz,
 decision_operation uuid, decision_case_revision bigint,
 unique(case_id,version),unique(case_id,send_operation),
 check(expires_at>sent_at)
);
create unique index jobin_quote_one_pending on private.jobin_quote_versions(case_id) where status='sent';
alter table private.jobin_quote_versions enable row level security;
revoke all on private.jobin_quote_versions from public,anon,authenticated,service_role;

-- Same bounded decimal grammar and half-up integer arithmetic as manual-quote.ts.
create function private.jobin_quote_scaled(input text,places integer,max_value bigint) returns bigint
language plpgsql immutable set search_path='' as $fn$
declare clean text:=replace(btrim(input,E' \t\n\r\f\v'),',','.'); n numeric;
begin
 if clean is null or length(clean)>16 or clean !~ ('^[0-9]+([.][0-9]{1,'||places||'})?$')
 then raise exception 'Incomplete or invalid quote amount' using errcode='22023';end if;
 n:=clean::numeric*power(10::numeric,places);
 if n>max_value then raise exception 'Quote amount out of range' using errcode='22023';end if;
 return n::bigint;
end $fn$;
revoke all on function private.jobin_quote_scaled(text,integer,bigint) from public,anon,authenticated,service_role;
create function private.jobin_quote_money(amount bigint,currency text) returns text
language sql immutable set search_path='' as $fn$
 select currency||' '||(amount/100)::text||'.'||lpad((amount%100)::text,2,'0');
$fn$;
revoke all on function private.jobin_quote_money(bigint,text) from public,anon,authenticated,service_role;
create function private.jobin_quote_customer_snapshot(d jsonb) returns jsonb
language plpgsql immutable set search_path='' as $fn$
declare line jsonb; projected jsonb; lines jsonb:='[]'; q bigint; p bigint; a bigint; sub bigint:=0;
 discount bigint; taxes bigint; net bigint; all_visible boolean:=true; currency text; result jsonb;
begin
 -- Reuse F01's structural validator, which still rejects non-null bindings.
 -- Authorization of those references is separate, mandatory in send.
 perform private.jobin_quote_draft_validate(d||'{"recipientId":null,"caseId":null}'::jsonb);
 if jsonb_array_length(d->'lines')=0
 or ((d->>'warrantyPending')::boolean and btrim(d->>'warranty',E' \t\n\r\f\v')='')
 or ((d->>'conditionsPending')::boolean and btrim(d->>'conditions',E' \t\n\r\f\v')='')
 then raise exception 'Incomplete quote' using errcode='22023';end if;
 currency:=d->>'currency';
 discount:=private.jobin_quote_scaled(d->>'discount',2,10000);
 taxes:=private.jobin_quote_scaled(d->>'tax',2,10000);
 for line in select value from jsonb_array_elements(d->'lines') loop
  q:=private.jobin_quote_scaled(line->>'quantity',3,1000000);
  p:=private.jobin_quote_scaled(line->>'price',2,10000000);
  if q=0 or btrim(line->>'description',E' \t\n\r\f\v')='' then raise exception 'Incomplete quote line' using errcode='22023';end if;
  a:=(q*p+500)/1000;
  sub:=sub+a;
  projected:=jsonb_build_object('id',line->'id','description',line->'description','quantity',line->'quantity','unit',line->'unit');
  if (line->>'showPrice')::boolean then
   projected:=projected||jsonb_build_object('unitPrice',private.jobin_quote_money(p,currency),'amount',private.jobin_quote_money(a,currency));
  else all_visible:=false;end if;
  lines:=lines||jsonb_build_array(projected);
 end loop;
 discount:=(sub*discount+5000)/10000;
 net:=sub-discount;
 taxes:=(net*taxes+5000)/10000;
 result:=jsonb_build_object('currency',currency,'lines',lines,'total',private.jobin_quote_money(net+taxes,currency),
 'warranty',btrim(d->>'warranty',E' \t\n\r\f\v'),'conditions',btrim(d->>'conditions',E' \t\n\r\f\v'),'validity',btrim(d->>'validity',E' \t\n\r\f\v'));
 if all_visible then result:=result||jsonb_build_object('breakdown',jsonb_build_object(
 'subtotal',private.jobin_quote_money(sub,currency),'discount',private.jobin_quote_money(discount,currency),'tax',private.jobin_quote_money(taxes,currency)));end if;
 return result;
end $fn$;
revoke all on function private.jobin_quote_customer_snapshot(jsonb) from public,anon,authenticated,service_role;
create function private.jobin_quote_version_json(v private.jobin_quote_versions) returns jsonb
language sql stable set search_path='' as $fn$
 select jsonb_build_object('id',v.id,'caseId',v.case_id,'version',v.version,'status',v.status,
 'sentAt',to_char(v.sent_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
 'expiresAt',to_char(v.expires_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
 'decidedAt',case when v.decided_at is null then null else to_char(v.decided_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') end,
 'customer',v.customer);
$fn$;
revoke all on function private.jobin_quote_version_json(private.jobin_quote_versions) from public,anon,authenticated,service_role;

create function private.jobin_quote_version_send(target uuid,expected_case bigint,target_draft uuid,expected_draft bigint,expected_latest bigint,expiry timestamptz,op uuid) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=private.jobin_quote_draft_actor(); c private.jobin_service_cases%rowtype; d private.jobin_quote_drafts%rowtype;
 v private.jobin_quote_versions%rowtype; latest bigint; observed timestamptz; snapshot jsonb;
begin
 if target is null or target_draft is null or expected_case is null or expected_case not between 1 and 9007199254740990
 or expected_draft is null or expected_draft not between 1 and 9007199254740991 or expected_latest is null or expected_latest not between 0 and 9007199254740990
 or expiry is null or not isfinite(expiry) or op is null or op='00000000-0000-0000-0000-000000000000'::uuid
 then raise exception 'Invalid quote send' using errcode='22023';end if;
 select * into c from private.jobin_service_cases x where x.id=target and x.recipient_id=actor for update;
 if not found then raise exception 'Case unavailable' using errcode='42501';end if;
 perform private.jobin_quote_draft_actor();
 if not private.jobin_service_case_pair_ok(c.requester_id,c.recipient_id) or not private.jobin_service_provider_eligible(actor)
 then raise exception 'Case unavailable' using errcode='42501';end if;
 select * into v from private.jobin_quote_versions x where x.case_id=target and x.send_operation=op;
 if found then
  if v.draft_id<>target_draft or v.draft_revision<>expected_draft or v.send_case_revision<>expected_case or v.version<>expected_latest+1 or v.expires_at<>expiry
  then raise exception 'Operation reused' using errcode='22023';end if;
  if c.revision<>expected_case+1 or v.status<>'sent' then raise exception 'Quote revision conflict' using errcode='40001';end if;
  return private.jobin_quote_version_json(v);
 end if;
 if c.revision<>expected_case then raise exception 'Case revision conflict' using errcode='40001';end if;
 select coalesce(max(x.version),0) into latest from private.jobin_quote_versions x where x.case_id=target;
 if latest<>expected_latest then raise exception 'Version conflict' using errcode='40001';end if;
 if (latest=0 and c.status<>'review') or (latest>0 and c.status not in ('review','sent','accepted','rejected','expired'))
 then raise exception 'Case not ready' using errcode='42501';end if;
 select * into d from private.jobin_quote_drafts x where x.id=target_draft and x.owner_id=actor for share;
 if not found then raise exception 'Draft unavailable' using errcode='42501';end if;
 if d.revision<>expected_draft then raise exception 'Draft revision conflict' using errcode='40001';end if;
 if d.draft->>'caseId' is distinct from target::text or d.draft->>'recipientId' is distinct from c.requester_id::text
 then raise exception 'Draft binding unavailable' using errcode='42501';end if;
 snapshot:=private.jobin_quote_customer_snapshot(d.draft);
 perform private.jobin_quote_draft_actor();
 observed:=date_trunc('milliseconds',clock_timestamp());
 if expiry<=observed or expiry<>date_trunc('milliseconds',expiry) then raise exception 'Invalid quote expiry' using errcode='22023';end if;
 update private.jobin_quote_versions x set status=case when x.expires_at<=observed then 'expired' else 'superseded' end
 where x.case_id=target and x.status='sent';
 insert into private.jobin_quote_versions(case_id,version,draft_id,draft_revision,send_operation,send_case_revision,customer,sent_at,expires_at)
 values(target,latest+1,target_draft,expected_draft,op,expected_case,snapshot,observed,expiry) returning * into v;
 update private.jobin_service_cases x set status='sent',revision=x.revision+1,updated_at=greatest(x.updated_at,observed) where x.id=target;
 insert into private.jobin_service_case_history(case_id,revision,actor_id,operation_id,action,status)
 values(target,expected_case+1,actor,op,'quote_send','sent');
 return private.jobin_quote_version_json(v);
end $fn$;
revoke all on function private.jobin_quote_version_send(uuid,bigint,uuid,bigint,bigint,timestamptz,uuid) from public,anon,authenticated,service_role;

create function private.jobin_quote_version_decide(target uuid,version_id uuid,expected_case bigint,expected_version bigint,decision text,op uuid) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=private.jobin_quote_draft_actor(); c private.jobin_service_cases%rowtype; v private.jobin_quote_versions%rowtype; observed timestamptz; next_status text;
begin
 if target is null or version_id is null or expected_case is null or expected_case not between 1 and 9007199254740990
 or expected_version is null or expected_version not between 1 and 9007199254740991 or decision is null or decision not in ('accept','reject','expire')
 or op is null or op='00000000-0000-0000-0000-000000000000'::uuid then raise exception 'Invalid quote decision' using errcode='22023';end if;
 select * into c from private.jobin_service_cases x where x.id=target and actor in (x.requester_id,x.recipient_id) for update;
 if not found then raise exception 'Case unavailable' using errcode='42501';end if;
 perform private.jobin_quote_draft_actor();
 if not private.jobin_service_case_pair_ok(c.requester_id,c.recipient_id) or (decision<>'expire' and actor<>c.requester_id)
 then raise exception 'Case unavailable' using errcode='42501';end if;
 select * into v from private.jobin_quote_versions x where x.case_id=target and x.id=version_id;
 if not found or v.version<>expected_version then raise exception 'Version unavailable' using errcode='42501';end if;
 next_status:=case decision when 'accept' then 'accepted' when 'reject' then 'rejected' else 'expired' end;
 if v.decision_operation=op then
  if v.status<>next_status or v.decision_case_revision<>expected_case then raise exception 'Operation reused' using errcode='22023';end if;
  if c.revision<>expected_case+1 then raise exception 'Case revision conflict' using errcode='40001';end if;
  -- Same participant must own the original history operation (including expiry).
  if not exists(select 1 from private.jobin_service_case_history x where x.case_id=target and x.revision=expected_case+1 and x.actor_id=actor and x.operation_id=op)
  then raise exception 'Operation unavailable' using errcode='42501';end if;
  return private.jobin_quote_version_json(v);
 end if;
 if c.revision<>expected_case or c.status<>'sent' or v.status<>'sent'
 or exists(select 1 from private.jobin_quote_versions x where x.case_id=target and x.version>v.version)
 then raise exception 'Quote revision conflict' using errcode='40001';end if;
 observed:=date_trunc('milliseconds',clock_timestamp());
 if (decision='expire' and observed<v.expires_at) or (decision<>'expire' and observed>=v.expires_at)
 then raise exception 'Quote expiry conflict' using errcode='22023';end if;
 update private.jobin_quote_versions x set status=next_status,decided_at=observed,decision_operation=op,decision_case_revision=expected_case
 where x.id=version_id returning * into v;
 update private.jobin_service_cases x set status=next_status,revision=x.revision+1,updated_at=greatest(x.updated_at,observed) where x.id=target;
 insert into private.jobin_service_case_history(case_id,revision,actor_id,operation_id,action,status)
 values(target,expected_case+1,actor,op,'quote_'||decision,next_status);
 return private.jobin_quote_version_json(v);
end $fn$;
revoke all on function private.jobin_quote_version_decide(uuid,uuid,bigint,bigint,text,uuid) from public,anon,authenticated,service_role;

create function private.jobin_quote_version_read(target uuid,version_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=private.jobin_quote_draft_actor(); v private.jobin_quote_versions%rowtype;
begin
 select x.* into v from private.jobin_quote_versions x join private.jobin_service_cases c on c.id=x.case_id
 where x.case_id=target and x.id=version_id and actor in (c.requester_id,c.recipient_id) and private.jobin_service_case_pair_ok(c.requester_id,c.recipient_id);
 if not found then return null;end if;
 return private.jobin_quote_version_json(v);
end $fn$;
revoke all on function private.jobin_quote_version_read(uuid,uuid) from public,anon,authenticated,service_role;

-- Extend the existing case filters; do not create another inbox.
create or replace function private.jobin_service_case_list(filter_name text,after_id uuid,page_size integer) returns jsonb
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
 and (filter_name='all' or (filter_name='new' and x.status='new') or (filter_name='active' and x.status in ('information','review','sent')) or (filter_name='closed' and x.status in ('accepted','rejected','expired','cancelled')))
 and private.jobin_service_case_pair_ok(x.requester_id,x.recipient_id)
 order by x.id limit page_size) q),'[]'::jsonb);
end $fn$;
revoke all on function private.jobin_service_case_list(text,uuid,integer) from public,anon,authenticated,service_role;


-- Latest first, bounded metadata only. No snapshot or draft fields in the list.
create function private.jobin_quote_version_list(target uuid,before_version bigint,page_size integer) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=private.jobin_quote_draft_actor();
begin
 if target is null or page_size is null or page_size not between 1 and 50
 or (before_version is not null and before_version not between 1 and 9007199254740991)
 then raise exception 'Invalid version page' using errcode='22023';end if;
 if not exists(select 1 from private.jobin_service_cases c where c.id=target
 and actor in (c.requester_id,c.recipient_id) and private.jobin_service_case_pair_ok(c.requester_id,c.recipient_id))
 then return '[]'::jsonb;end if;
 return coalesce((select jsonb_agg(q.summary order by q.version desc) from
 (select x.version,jsonb_build_object('id',x.id,'caseId',x.case_id,'version',x.version,'status',x.status,
 'sentAt',to_char(x.sent_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
 'expiresAt',to_char(x.expires_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
 'decidedAt',case when x.decided_at is null then null else to_char(x.decided_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') end) summary
 from private.jobin_quote_versions x where x.case_id=target and (before_version is null or x.version<before_version)
 order by x.version desc limit page_size) q),'[]'::jsonb);
end $fn$;
revoke all on function private.jobin_quote_version_list(uuid,bigint,integer) from public,anon,authenticated,service_role;

-- Bound drafts are still private to their owner. Ordinary F01 saves may not
-- unbind them or move their content to another customer. No new execute grants.
create function private.jobin_quote_draft_binding_immutable() returns trigger
language plpgsql security invoker set search_path='' as $fn$
begin
 if (old.draft->'caseId'<>'null'::jsonb or old.draft->'recipientId'<>'null'::jsonb)
 and (new.draft->'caseId' is distinct from old.draft->'caseId'
 or new.draft->'recipientId' is distinct from old.draft->'recipientId')
 then raise exception 'Draft binding immutable' using errcode='42501';end if;
 return new;
end $fn$;
revoke all on function private.jobin_quote_draft_binding_immutable() from public,anon,authenticated,service_role;
create trigger jobin_quote_draft_binding_immutable before update of draft on private.jobin_quote_drafts
 for each row execute function private.jobin_quote_draft_binding_immutable();

-- Explicitly save a previously stored draft against one reviewed case. The
-- recipient is checked against the actual requester, never an independent choice.
-- Lock order matches send: case before draft; reuse F01 owner operation lock.
create function private.jobin_quote_draft_save_for_case(op uuid,target uuid,expected bigint,target_case uuid,expected_case bigint,payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=private.jobin_quote_draft_actor(); c private.jobin_service_cases%rowtype;
 saved private.jobin_quote_drafts%rowtype; prior private.jobin_quote_draft_operations%rowtype; cmd jsonb; answer jsonb;
begin
 if op is null or op='00000000-0000-0000-0000-000000000000'::uuid or target is null
 or target_case is null or expected is null or expected not between 1 and 9007199254740990
 or expected_case is null or expected_case not between 1 and 9007199254740991
 or jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>131072
 or jsonb_typeof(payload->'caseId') is distinct from 'string'
 or jsonb_typeof(payload->'recipientId') is distinct from 'string'
 then raise exception 'Invalid bound draft command' using errcode='22023';end if;
 -- Preserve the strict F01 shape and all bounds. Validate binding separately.
 perform private.jobin_quote_draft_validate(payload||'{"caseId":null,"recipientId":null}'::jsonb);
 select * into c from private.jobin_service_cases x where x.id=target_case and x.recipient_id=actor for share;
 if not found then raise exception 'Case unavailable' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_quote_draft:'||actor::text,0));
 perform private.jobin_quote_draft_actor();
 if not private.jobin_service_case_pair_ok(c.requester_id,c.recipient_id)
 or not private.jobin_service_provider_eligible(actor)
 or c.status not in ('review','sent','accepted','rejected','expired')
 or payload->>'caseId' is distinct from c.id::text
 or payload->>'recipientId' is distinct from c.requester_id::text
 then raise exception 'Case unavailable' using errcode='42501';end if;
 if c.revision<>expected_case then raise exception 'Case revision conflict' using errcode='40001';end if;
 select * into saved from private.jobin_quote_drafts x where x.id=target and x.owner_id=actor for update;
 if not found then raise exception 'Draft unavailable' using errcode='42501';end if;
 if (saved.draft->'caseId'<>'null'::jsonb or saved.draft->'recipientId'<>'null'::jsonb)
 and (saved.draft->>'caseId' is distinct from c.id::text or saved.draft->>'recipientId' is distinct from c.requester_id::text)
 then raise exception 'Draft binding immutable' using errcode='42501';end if;
 cmd:=jsonb_build_object('kind','save_for_case','id',target,'expected',expected,'caseId',target_case,'expectedCase',expected_case);
 select * into prior from private.jobin_quote_draft_operations x where x.owner_id=actor and x.operation_id=op;
 if found then
  if prior.result->>'deleted'='true' then raise exception 'Draft unavailable' using errcode='42501';end if;
  if prior.command<>cmd or prior.result->'draft' is distinct from payload then raise exception 'Operation reused' using errcode='22023';end if;
  if saved.revision<>expected+1 or saved.draft is distinct from payload then raise exception 'Draft revision conflict' using errcode='40001';end if;
  return prior.result;
 end if;
 if saved.revision<>expected then raise exception 'Draft revision conflict' using errcode='40001';end if;
 perform private.jobin_quote_draft_actor();
 update private.jobin_quote_drafts x set draft=payload,revision=x.revision+1,updated_at=greatest(x.updated_at,clock_timestamp())
 where x.id=target and x.owner_id=actor returning * into saved;
 answer:=jsonb_build_object('id',saved.id,'revision',saved.revision,'draft',saved.draft);
 insert into private.jobin_quote_draft_operations(owner_id,operation_id,command,result) values(actor,op,cmd,answer);
 return answer;
end $fn$;
revoke all on function private.jobin_quote_draft_save_for_case(uuid,uuid,bigint,uuid,bigint,jsonb) from public,anon,authenticated,service_role;

-- JQ-F05: one authorized metadata page for the draft selector. No execute grant.
create function private.jobin_quote_draft_list_for_case(target uuid,after_id uuid,page_size integer) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=private.jobin_quote_draft_actor(); c private.jobin_service_cases%rowtype;
begin
 if target is null or page_size is null or page_size not between 1 and 50
 then raise exception 'Invalid draft page' using errcode='22023';end if;
 select * into c from private.jobin_service_cases x where x.id=target and x.recipient_id=actor;
 if not found or c.status not in ('review','sent','accepted','rejected','expired')
 or not private.jobin_service_provider_eligible(actor) or not private.jobin_service_case_pair_ok(c.requester_id,c.recipient_id)
 then return '[]'::jsonb;end if;
 return coalesce((select jsonb_agg(q.summary order by q.id) from
 (select d.id,jsonb_build_object('id',d.id,'caseId',target,'revision',d.revision,'updatedAt',d.updated_at,
 'binding',case when d.draft->>'caseId' is null then 'unbound' else 'case' end) summary
 from private.jobin_quote_drafts d where d.owner_id=actor and (after_id is null or d.id>after_id)
 and ((d.draft->'caseId'='null'::jsonb and d.draft->'recipientId'='null'::jsonb)
 or (d.draft->>'caseId'=target::text and d.draft->>'recipientId'=c.requester_id::text))
 order by d.id limit page_size) q),'[]'::jsonb);
end $fn$;
revoke all on function private.jobin_quote_draft_list_for_case(uuid,uuid,integer) from public,anon,authenticated,service_role;
