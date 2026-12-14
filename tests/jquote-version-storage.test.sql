\set ON_ERROR_STOP on
begin;
create table auth.sessions(id uuid primary key,user_id uuid not null references auth.users(id),not_after timestamptz);
create function auth.jwt() returns jsonb language sql stable as $jwt$
 select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb;
$jwt$;
\ir ../supabase/security-review/jquote-drafts.sql
\ir ../supabase/security-review/jquote-service-cases.sql
\ir ../supabase/security-review/jquote-versions.sql
insert into auth.users(id,raw_user_meta_data) values
 ('a1111111-1111-4111-8111-111111111111','{"account_type":"personal","display_name":"Customer"}'),
 ('b2222222-2222-4222-8222-222222222222','{"account_type":"company","display_name":"Provider"}'),
 ('c3333333-3333-4333-8333-333333333333','{"account_type":"personal","display_name":"Other"}');
insert into auth.sessions values
 ('a1111111-aaaa-4111-8111-111111111111','a1111111-1111-4111-8111-111111111111',null),
 ('b2222222-bbbb-4222-8222-222222222222','b2222222-2222-4222-8222-222222222222',null),
 ('c3333333-cccc-4333-8333-333333333333','c3333333-3333-4333-8333-333333333333',null);
create function pg_temp.version_assert(ok boolean,label text) returns void language plpgsql as $fn$
begin if not coalesce(ok,false) then raise exception 'JQ-F04: %',label;end if;end $fn$;
create function pg_temp.version_expect(statement text,expected text) returns void language plpgsql as $fn$
begin
 begin execute statement;exception when others then if sqlstate=expected then return;else raise;end if;end;
 raise exception 'Unexpected success: %',statement;
end $fn$;
select pg_temp.version_assert(not has_table_privilege('authenticated','private.jobin_quote_versions','SELECT'),'no raw access');
select pg_temp.version_assert(not has_function_privilege('authenticated','private.jobin_quote_version_send(uuid,bigint,uuid,bigint,bigint,timestamptz,uuid)','EXECUTE'),'candidate disabled');
select pg_temp.version_assert(not has_function_privilege('anon','private.jobin_quote_version_read(uuid,uuid)','EXECUTE'),'anon denied');
-- Seed an unbound private draft and a reviewed case. Bind via the candidate operation, not a direct fixture update.
insert into private.jobin_service_cases(id,requester_id,recipient_id,creation_operation,request,status,revision) values
 ('11111111-1111-4111-8111-111111111111','a1111111-1111-4111-8111-111111111111','b2222222-2222-4222-8222-222222222222',gen_random_uuid(),
 '{"recipientId":"b2222222-2222-4222-8222-222222222222","kind":"repair","source":"panel","description":"Motor","area":"","availability":""}','review',2);
select set_config('test.version.draft','{"recipientId":"a1111111-1111-4111-8111-111111111111","caseId":"11111111-1111-4111-8111-111111111111","currency":"USD","lines":[{"id":1,"description":"Motor","quantity":"2","unit":"unidad","price":"350","showPrice":false},{"id":2,"description":"Labor","quantity":"1,005","unit":"hora","price":"10.01","showPrice":true}],"discount":"10","tax":"5","warranty":"30 días","conditions":"","validity":"","warrantyPending":false,"conditionsPending":false}',true);
insert into private.jobin_quote_drafts(id,owner_id,revision,draft) values
 ('22222222-2222-4222-8222-222222222222','b2222222-2222-4222-8222-222222222222',3,current_setting('test.version.draft')::jsonb||'{"caseId":null,"recipientId":null}'::jsonb);
insert into private.jobin_service_cases(id,requester_id,recipient_id,creation_operation,request,status,revision) values
 ('99999999-9999-4999-8999-999999999999','c3333333-3333-4333-8333-333333333333','b2222222-2222-4222-8222-222222222222',gen_random_uuid(),
 '{"recipientId":"b2222222-2222-4222-8222-222222222222","kind":"repair","source":"panel","description":"Other motor","area":"","availability":""}','review',2);
select pg_temp.version_assert(not has_function_privilege('authenticated','private.jobin_quote_draft_save_for_case(uuid,uuid,bigint,uuid,bigint,jsonb)','EXECUTE'),'binding remains disabled');
grant execute on function private.jobin_quote_draft_save_for_case(uuid,uuid,bigint,uuid,bigint,jsonb) to authenticated;
select pg_temp.version_assert(private.jobin_quote_customer_snapshot(current_setting('test.version.draft')::jsonb)->>'total'='USD 671.00','rounded total parity');
select pg_temp.version_assert(private.jobin_quote_customer_snapshot(current_setting('test.version.draft')::jsonb)->'lines'->1->>'amount'='USD 10.06','line rounding');
select pg_temp.version_assert(not(private.jobin_quote_customer_snapshot(current_setting('test.version.draft')::jsonb) ? 'breakdown'),'mixed visibility hides breakdown');
select pg_temp.version_expect($q$select private.jobin_quote_customer_snapshot(jsonb_set(current_setting('test.version.draft')::jsonb,'{lines,0,quantity}','""'))$q$,'22023');
grant execute on function private.jobin_quote_version_send(uuid,bigint,uuid,bigint,bigint,timestamptz,uuid),private.jobin_quote_version_decide(uuid,uuid,bigint,bigint,text,uuid),private.jobin_quote_version_read(uuid,uuid),private.jobin_service_case_list(text,uuid,integer) to authenticated;
select set_config('test.version.expiry',date_trunc('milliseconds',clock_timestamp()+interval '7 days')::text,true);
set local role authenticated;
select set_config('request.jwt.claim.sub','b2222222-2222-4222-8222-222222222222',true);
select set_config('request.jwt.claims','{"session_id":"b2222222-bbbb-4222-8222-222222222222"}',true);
-- The draft exists but cannot be sent before explicit binding.
select pg_temp.version_expect($q$select private.jobin_quote_version_send('11111111-1111-4111-8111-111111111111',2,'22222222-2222-4222-8222-222222222222',3,0,current_setting('test.version.expiry')::timestamptz,gen_random_uuid())$q$,'42501');
select pg_temp.version_expect($q$select private.jobin_quote_draft_save_for_case(gen_random_uuid(),'22222222-2222-4222-8222-222222222222',3,'11111111-1111-4111-8111-111111111111',1,current_setting('test.version.draft')::jsonb)$q$,'40001');
select pg_temp.version_expect($q$select private.jobin_quote_draft_save_for_case(gen_random_uuid(),'22222222-2222-4222-8222-222222222222',3,'11111111-1111-4111-8111-111111111111',2,jsonb_set(current_setting('test.version.draft')::jsonb,'{recipientId}','"c3333333-3333-4333-8333-333333333333"'))$q$,'42501');
select set_config('test.version.bound',private.jobin_quote_draft_save_for_case('dddddddd-dddd-4ddd-8ddd-dddddddddddd','22222222-2222-4222-8222-222222222222',3,'11111111-1111-4111-8111-111111111111',2,current_setting('test.version.draft')::jsonb)::text,true);
select pg_temp.version_assert(current_setting('test.version.bound')::jsonb->>'revision'='4','binding increments revision');
select pg_temp.version_assert(private.jobin_quote_draft_save_for_case('dddddddd-dddd-4ddd-8ddd-dddddddddddd','22222222-2222-4222-8222-222222222222',3,'11111111-1111-4111-8111-111111111111',2,current_setting('test.version.draft')::jsonb)=current_setting('test.version.bound')::jsonb,'binding retry');
select pg_temp.version_expect($q$select private.jobin_quote_draft_save(gen_random_uuid(),'22222222-2222-4222-8222-222222222222',4,current_setting('test.version.draft')::jsonb||'{"caseId":null,"recipientId":null}'::jsonb)$q$,'42501');
select pg_temp.version_expect($q$select private.jobin_quote_draft_save_for_case(gen_random_uuid(),'22222222-2222-4222-8222-222222222222',4,'99999999-9999-4999-8999-999999999999',2,current_setting('test.version.draft')::jsonb||'{"caseId":"99999999-9999-4999-8999-999999999999","recipientId":"c3333333-3333-4333-8333-333333333333"}'::jsonb)$q$,'42501');
select pg_temp.version_expect($q$select private.jobin_quote_version_send('11111111-1111-4111-8111-111111111111',2,'22222222-2222-4222-8222-222222222222',3,0,current_setting('test.version.expiry')::timestamptz,gen_random_uuid())$q$,'40001');
select set_config('test.version.first',private.jobin_quote_version_send('11111111-1111-4111-8111-111111111111',2,'22222222-2222-4222-8222-222222222222',4,0,current_setting('test.version.expiry')::timestamptz,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')::text,true);
select set_config('test.version.id',current_setting('test.version.first')::jsonb->>'id',true);
select pg_temp.version_assert(private.jobin_quote_version_send('11111111-1111-4111-8111-111111111111',2,'22222222-2222-4222-8222-222222222222',4,0,current_setting('test.version.expiry')::timestamptz,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')=current_setting('test.version.first')::jsonb,'send retry');
select pg_temp.version_expect($q$select private.jobin_quote_version_decide('11111111-1111-4111-8111-111111111111',current_setting('test.version.id')::uuid,3,1,'accept',gen_random_uuid())$q$,'42501');
select set_config('request.jwt.claim.sub','c3333333-3333-4333-8333-333333333333',true);
select set_config('request.jwt.claims','{"session_id":"c3333333-cccc-4333-8333-333333333333"}',true);
select pg_temp.version_assert(private.jobin_quote_version_read('11111111-1111-4111-8111-111111111111',current_setting('test.version.id')::uuid) is null,'other account denied');
select set_config('request.jwt.claim.sub','a1111111-1111-4111-8111-111111111111',true);
select set_config('request.jwt.claims','{"session_id":"a1111111-aaaa-4111-8111-111111111111"}',true);
select pg_temp.version_assert(private.jobin_quote_version_read('11111111-1111-4111-8111-111111111111',current_setting('test.version.id')::uuid)=current_setting('test.version.first')::jsonb,'same delivered snapshot');
select pg_temp.version_assert(not(private.jobin_quote_version_read('11111111-1111-4111-8111-111111111111',current_setting('test.version.id')::uuid)->'customer'->'lines'->0 ? 'unitPrice'),'hidden price never returned');
select pg_temp.version_assert(private.jobin_service_case_list('active',null,20)->0->>'status'='sent','sent appears active');
select pg_temp.version_expect($q$select private.jobin_quote_version_decide('11111111-1111-4111-8111-111111111111',current_setting('test.version.id')::uuid,3,1,'expire',gen_random_uuid())$q$,'22023');
select set_config('test.version.accepted',private.jobin_quote_version_decide('11111111-1111-4111-8111-111111111111',current_setting('test.version.id')::uuid,3,1,'accept','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')::text,true);
select pg_temp.version_assert(private.jobin_quote_version_decide('11111111-1111-4111-8111-111111111111',current_setting('test.version.id')::uuid,3,1,'accept','bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')=current_setting('test.version.accepted')::jsonb,'accept retry');
select pg_temp.version_assert(private.jobin_service_case_list('closed',null,20)->0->>'status'='accepted','accepted appears closed');
select pg_temp.version_expect($q$select private.jobin_quote_draft_save_for_case(gen_random_uuid(),'22222222-2222-4222-8222-222222222222',4,'11111111-1111-4111-8111-111111111111',4,current_setting('test.version.draft')::jsonb)$q$,'42501');
select pg_temp.version_assert(private.jobin_quote_draft_read('22222222-2222-4222-8222-222222222222') is null,'client cannot read source draft');
select set_config('request.jwt.claim.sub','b2222222-2222-4222-8222-222222222222',true);
select set_config('request.jwt.claims','{"session_id":"b2222222-bbbb-4222-8222-222222222222"}',true);
select pg_temp.version_assert(private.jobin_quote_draft_save_for_case(gen_random_uuid(),'22222222-2222-4222-8222-222222222222',4,'11111111-1111-4111-8111-111111111111',4,jsonb_set(current_setting('test.version.draft')::jsonb,'{lines,0,price}','"500"'))->>'revision'='5','bound edit by provider');
select set_config('test.version.second',private.jobin_quote_version_send('11111111-1111-4111-8111-111111111111',4,'22222222-2222-4222-8222-222222222222',5,1,current_setting('test.version.expiry')::timestamptz,gen_random_uuid())::text,true);
select pg_temp.version_assert(private.jobin_quote_version_read('11111111-1111-4111-8111-111111111111',current_setting('test.version.id')::uuid)=current_setting('test.version.accepted')::jsonb,'prior accepted snapshot remains unchanged');
select set_config('test.version.third',private.jobin_quote_version_send('11111111-1111-4111-8111-111111111111',5,'22222222-2222-4222-8222-222222222222',5,2,current_setting('test.version.expiry')::timestamptz,gen_random_uuid())::text,true);
select pg_temp.version_assert(private.jobin_quote_version_read('11111111-1111-4111-8111-111111111111',(current_setting('test.version.second')::jsonb->>'id')::uuid)->>'status'='superseded','pending version superseded');
select set_config('request.jwt.claim.sub','a1111111-1111-4111-8111-111111111111',true);
select set_config('request.jwt.claims','{"session_id":"a1111111-aaaa-4111-8111-111111111111"}',true);
select pg_temp.version_expect($q$select private.jobin_quote_version_decide('11111111-1111-4111-8111-111111111111',(current_setting('test.version.second')::jsonb->>'id')::uuid,6,2,'accept',gen_random_uuid())$q$,'40001');
select pg_temp.version_assert(private.jobin_quote_version_decide('11111111-1111-4111-8111-111111111111',(current_setting('test.version.third')::jsonb->>'id')::uuid,6,3,'reject',gen_random_uuid())->>'status'='rejected','reject exact current version');
reset role;
-- Fixture-only expired fourth version: no sleeping or dependence on wall-clock progression.
insert into private.jobin_quote_versions(case_id,version,draft_id,draft_revision,send_operation,send_case_revision,customer,sent_at,expires_at)
values('11111111-1111-4111-8111-111111111111',4,'22222222-2222-4222-8222-222222222222',5,gen_random_uuid(),7,current_setting('test.version.first')::jsonb->'customer',clock_timestamp()-interval '2 days',clock_timestamp()-interval '1 day');
update private.jobin_service_cases set status='sent',revision=8 where id='11111111-1111-4111-8111-111111111111';
select set_config('test.version.expired',(select id::text from private.jobin_quote_versions where version=4),true);
set local role authenticated;
select pg_temp.version_expect($q$select private.jobin_quote_version_decide('11111111-1111-4111-8111-111111111111',current_setting('test.version.expired')::uuid,8,4,'accept',gen_random_uuid())$q$,'22023');
select pg_temp.version_assert(private.jobin_quote_version_decide('11111111-1111-4111-8111-111111111111',current_setting('test.version.expired')::uuid,8,4,'expire',gen_random_uuid())->>'status'='expired','expiry explicit');
reset role;
select pg_temp.version_assert((select count(*)=4 from private.jobin_quote_versions),'no duplicate versions');
select pg_temp.version_assert((select count(*)=6 from private.jobin_service_case_history),'one history entry per real action');
select pg_temp.version_assert(not has_function_privilege('authenticated','private.jobin_quote_version_list(uuid,bigint,integer)','EXECUTE'),'history remains disabled');
grant execute on function private.jobin_quote_version_list(uuid,bigint,integer) to authenticated;
set local role authenticated;
select pg_temp.version_assert(private.jobin_quote_version_list('11111111-1111-4111-8111-111111111111',null,1)->0->>'version'='4','latest first');
select pg_temp.version_assert(private.jobin_quote_version_list('11111111-1111-4111-8111-111111111111',4,2)->0->>'version'='3','history cursor');
select pg_temp.version_assert(private.jobin_quote_version_list('11111111-1111-4111-8111-111111111111',4,2)->1->>'version'='2','history second row');
select pg_temp.version_assert(not(private.jobin_quote_version_list('11111111-1111-4111-8111-111111111111',null,1)->0 ? 'customer'),'no snapshot on list');
select pg_temp.version_assert(private.jobin_quote_version_list('11111111-1111-4111-8111-111111111111',1,20)='[]'::jsonb,'end cursor');
select pg_temp.version_expect($q$select private.jobin_quote_version_list('11111111-1111-4111-8111-111111111111',null,51)$q$,'22023');
select set_config('request.jwt.claim.sub','c3333333-3333-4333-8333-333333333333',true);
select set_config('request.jwt.claims','{"session_id":"c3333333-cccc-4333-8333-333333333333"}',true);
select pg_temp.version_assert(private.jobin_quote_version_list('11111111-1111-4111-8111-111111111111',null,20)='[]'::jsonb,'unrelated history denied');
reset role;
-- Selector exposes only eligible own metadata; no source contents or other case.
insert into private.jobin_quote_drafts(id,owner_id,draft) values
 ('33333333-3333-4333-8333-333333333333','b2222222-2222-4222-8222-222222222222',current_setting('test.version.draft')::jsonb||'{"caseId":null,"recipientId":null}'::jsonb),
 ('44444444-4444-4444-8444-444444444444','b2222222-2222-4222-8222-222222222222',current_setting('test.version.draft')::jsonb||'{"caseId":"99999999-9999-4999-8999-999999999999","recipientId":"c3333333-3333-4333-8333-333333333333"}'::jsonb),
 ('55555555-5555-4555-8555-555555555555','a1111111-1111-4111-8111-111111111111',current_setting('test.version.draft')::jsonb||'{"caseId":null,"recipientId":null}'::jsonb);
select pg_temp.version_assert(not has_function_privilege('authenticated','private.jobin_quote_draft_list_for_case(uuid,uuid,integer)','EXECUTE'),'selector disabled');
grant execute on function private.jobin_quote_draft_list_for_case(uuid,uuid,integer) to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub','b2222222-2222-4222-8222-222222222222',true);
select set_config('request.jwt.claims','{"session_id":"b2222222-bbbb-4222-8222-222222222222"}',true);
select pg_temp.version_assert(jsonb_array_length(private.jobin_quote_draft_list_for_case('11111111-1111-4111-8111-111111111111',null,20))=2,'only own unbound and same-case drafts');
select pg_temp.version_assert(private.jobin_quote_draft_list_for_case('11111111-1111-4111-8111-111111111111',null,1)->0->>'binding'='case','bound first by ID');
select pg_temp.version_assert(private.jobin_quote_draft_list_for_case('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222',1)->0->>'binding'='unbound','keyset next');
select pg_temp.version_assert(not(private.jobin_quote_draft_list_for_case('11111111-1111-4111-8111-111111111111',null,1)->0 ? 'draft'),'no private content in selector');
select set_config('request.jwt.claim.sub','a1111111-1111-4111-8111-111111111111',true);
select set_config('request.jwt.claims','{"session_id":"a1111111-aaaa-4111-8111-111111111111"}',true);
select pg_temp.version_assert(private.jobin_quote_draft_list_for_case('11111111-1111-4111-8111-111111111111',null,20)='[]'::jsonb,'customer cannot list provider drafts');
reset role;
-- Candidate RPC surface remains closed outside this disposable transaction.
\ir ../supabase/security-review/jquote-rpc-candidate.sql
select pg_temp.version_assert(not has_function_privilege('authenticated','public.jobin_service_case_create(uuid,jsonb)','EXECUTE') and not has_function_privilege('anon','public.jobin_service_case_create(uuid,jsonb)','EXECUTE') and not has_function_privilege('service_role','public.jobin_service_case_create(uuid,jsonb)','EXECUTE'),'RPC disabled: jobin_service_case_create');
select pg_temp.version_assert(not has_function_privilege('authenticated','public.jobin_service_case_read(uuid)','EXECUTE') and not has_function_privilege('anon','public.jobin_service_case_read(uuid)','EXECUTE') and not has_function_privilege('service_role','public.jobin_service_case_read(uuid)','EXECUTE'),'RPC disabled: jobin_service_case_read');
select pg_temp.version_assert(not has_function_privilege('authenticated','public.jobin_service_case_list(text,uuid,integer)','EXECUTE') and not has_function_privilege('anon','public.jobin_service_case_list(text,uuid,integer)','EXECUTE') and not has_function_privilege('service_role','public.jobin_service_case_list(text,uuid,integer)','EXECUTE'),'RPC disabled: jobin_service_case_list');
select pg_temp.version_assert(not has_function_privilege('authenticated','public.jobin_service_case_transition(uuid,bigint,uuid,text)','EXECUTE') and not has_function_privilege('anon','public.jobin_service_case_transition(uuid,bigint,uuid,text)','EXECUTE') and not has_function_privilege('service_role','public.jobin_service_case_transition(uuid,bigint,uuid,text)','EXECUTE'),'RPC disabled: jobin_service_case_transition');
select pg_temp.version_assert(not has_function_privilege('authenticated','public.jobin_quote_draft_list_for_case(uuid,uuid,integer)','EXECUTE') and not has_function_privilege('anon','public.jobin_quote_draft_list_for_case(uuid,uuid,integer)','EXECUTE') and not has_function_privilege('service_role','public.jobin_quote_draft_list_for_case(uuid,uuid,integer)','EXECUTE'),'RPC disabled: jobin_quote_draft_list_for_case');
select pg_temp.version_assert(not has_function_privilege('authenticated','public.jobin_quote_draft_save_for_case(uuid,uuid,bigint,uuid,bigint,jsonb)','EXECUTE') and not has_function_privilege('anon','public.jobin_quote_draft_save_for_case(uuid,uuid,bigint,uuid,bigint,jsonb)','EXECUTE') and not has_function_privilege('service_role','public.jobin_quote_draft_save_for_case(uuid,uuid,bigint,uuid,bigint,jsonb)','EXECUTE'),'RPC disabled: jobin_quote_draft_save_for_case');
select pg_temp.version_assert(not has_function_privilege('authenticated','public.jobin_quote_version_list(uuid,bigint,integer)','EXECUTE') and not has_function_privilege('anon','public.jobin_quote_version_list(uuid,bigint,integer)','EXECUTE') and not has_function_privilege('service_role','public.jobin_quote_version_list(uuid,bigint,integer)','EXECUTE'),'RPC disabled: jobin_quote_version_list');
select pg_temp.version_assert(not has_function_privilege('authenticated','public.jobin_quote_version_read(uuid,uuid)','EXECUTE') and not has_function_privilege('anon','public.jobin_quote_version_read(uuid,uuid)','EXECUTE') and not has_function_privilege('service_role','public.jobin_quote_version_read(uuid,uuid)','EXECUTE'),'RPC disabled: jobin_quote_version_read');
select pg_temp.version_assert(not has_function_privilege('authenticated','public.jobin_quote_version_send(uuid,bigint,uuid,bigint,bigint,timestamptz,uuid)','EXECUTE') and not has_function_privilege('anon','public.jobin_quote_version_send(uuid,bigint,uuid,bigint,bigint,timestamptz,uuid)','EXECUTE') and not has_function_privilege('service_role','public.jobin_quote_version_send(uuid,bigint,uuid,bigint,bigint,timestamptz,uuid)','EXECUTE'),'RPC disabled: jobin_quote_version_send');
select pg_temp.version_assert(not has_function_privilege('authenticated','public.jobin_quote_version_decide(uuid,uuid,bigint,bigint,text,uuid)','EXECUTE') and not has_function_privilege('anon','public.jobin_quote_version_decide(uuid,uuid,bigint,bigint,text,uuid)','EXECUTE') and not has_function_privilege('service_role','public.jobin_quote_version_decide(uuid,uuid,bigint,bigint,text,uuid)','EXECUTE'),'RPC disabled: jobin_quote_version_decide');
-- Grant only the read/picker/decision wrappers here to exercise the boundary.
grant execute on function private.jobin_quote_version_read(uuid,uuid),private.jobin_quote_draft_list_for_case(uuid,uuid,integer),private.jobin_quote_version_decide(uuid,uuid,bigint,bigint,text,uuid) to authenticated;
grant execute on function public.jobin_quote_version_read(uuid,uuid),public.jobin_quote_draft_list_for_case(uuid,uuid,integer),public.jobin_quote_version_decide(uuid,uuid,bigint,bigint,text,uuid) to authenticated;
set local role authenticated;
select set_config('request.jwt.claim.sub','b2222222-2222-4222-8222-222222222222',true);
select set_config('request.jwt.claims','{"session_id":"b2222222-bbbb-4222-8222-222222222222"}',true);
select pg_temp.version_assert(jsonb_array_length(public.jobin_quote_draft_list_for_case('11111111-1111-4111-8111-111111111111',null,20))=2,'RPC provider picker');
select pg_temp.version_expect($q$select public.jobin_quote_version_decide('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222',1,1,'expire',gen_random_uuid())$q$,'22023');
select set_config('request.jwt.claim.sub','a1111111-1111-4111-8111-111111111111',true);
select set_config('request.jwt.claims','{"session_id":"a1111111-aaaa-4111-8111-111111111111"}',true);
select pg_temp.version_assert(public.jobin_quote_draft_list_for_case('11111111-1111-4111-8111-111111111111',null,20)='[]'::jsonb,'RPC customer cannot read drafts');
select set_config('request.jwt.claim.sub','c3333333-3333-4333-8333-333333333333',true);
select set_config('request.jwt.claims','{"session_id":"c3333333-cccc-4333-8333-333333333333"}',true);
select pg_temp.version_assert(public.jobin_quote_version_read('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222') is null,'RPC outsider denied');
reset role;
rollback;
