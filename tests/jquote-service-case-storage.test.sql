\set ON_ERROR_STOP on
begin;
create table auth.sessions(id uuid primary key,user_id uuid not null references auth.users(id),not_after timestamptz);
create function auth.jwt() returns jsonb language sql stable as $jwt$
 select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb;
$jwt$;
\ir ../supabase/security-review/jquote-drafts.sql
\ir ../supabase/security-review/jquote-service-cases.sql
insert into auth.users(id,raw_user_meta_data) values
 ('a1111111-1111-4111-8111-111111111111','{"account_type":"personal","display_name":"Customer"}'),
 ('b2222222-2222-4222-8222-222222222222','{"account_type":"company","display_name":"Provider"}'),
 ('c3333333-3333-4333-8333-333333333333','{"account_type":"personal","display_name":"Other"}');
insert into auth.sessions values
 ('a1111111-aaaa-4111-8111-111111111111','a1111111-1111-4111-8111-111111111111',null),
 ('b2222222-bbbb-4222-8222-222222222222','b2222222-2222-4222-8222-222222222222',null),
 ('c3333333-cccc-4333-8333-333333333333','c3333333-3333-4333-8333-333333333333',null);
create function pg_temp.case_assert(ok boolean,label text) returns void language plpgsql as $fn$
begin if not coalesce(ok,false) then raise exception 'JQ-F03: %',label;end if;end $fn$;
create function pg_temp.case_expect(statement text,expected text) returns void language plpgsql as $fn$
begin
 begin execute statement;exception when others then if sqlstate=expected then return;else raise;end if;end;
 raise exception 'Unexpected success: %',statement;
end $fn$;
select pg_temp.case_assert(not has_table_privilege('authenticated','private.jobin_service_cases','SELECT'),'no direct case read');
select pg_temp.case_assert(not has_table_privilege('authenticated','private.jobin_service_case_history','INSERT'),'no direct history write');
select pg_temp.case_assert(not has_function_privilege('authenticated','private.jobin_service_case_create(uuid,jsonb)','EXECUTE'),'candidate disabled');
select pg_temp.case_assert(not has_function_privilege('anon','private.jobin_service_case_read(uuid)','EXECUTE'),'anon denied');
select pg_temp.case_assert(not has_table_privilege('authenticated','private.jobin_service_request_preferences','UPDATE'),'no direct preference change');
select pg_temp.case_assert(not has_function_privilege('authenticated','private.jobin_service_receiving_set(boolean)','EXECUTE'),'consent candidate disabled');
-- Enable candidate functions only inside this rollback-only fixture.
grant execute on function private.jobin_service_receiving_read(),private.jobin_service_receiving_set(boolean) to authenticated;
grant execute on function private.jobin_service_case_create(uuid,jsonb),private.jobin_service_case_read(uuid),private.jobin_service_case_list(text,uuid,integer),private.jobin_service_case_transition(uuid,bigint,uuid,text) to authenticated;
select set_config('test.case.payload','{"recipientId":"b2222222-2222-4222-8222-222222222222","kind":"repair","source":"panel","description":"Motor needs repair","area":"City","availability":""}',true);
set local role authenticated;
select set_config('request.jwt.claim.sub','a1111111-1111-4111-8111-111111111111',true);
select set_config('request.jwt.claims','{"session_id":"a1111111-aaaa-4111-8111-111111111111"}',true);
select pg_temp.case_expect($q$select private.jobin_service_case_create(gen_random_uuid(),jsonb_set(current_setting('test.case.payload')::jsonb,'{source}','"live"'))$q$,'22023');
select pg_temp.case_expect($q$select private.jobin_service_case_create(gen_random_uuid(),current_setting('test.case.payload')::jsonb||'{"price":25}')$q$,'22023');
select pg_temp.case_expect($q$select private.jobin_service_case_create(gen_random_uuid(),jsonb_set(current_setting('test.case.payload')::jsonb,'{recipientId}','"a1111111-1111-4111-8111-111111111111"'))$q$,'42501');
select pg_temp.case_expect($q$select private.jobin_service_case_create(gen_random_uuid(),current_setting('test.case.payload')::jsonb)$q$,'42501');
select set_config('request.jwt.claim.sub','b2222222-2222-4222-8222-222222222222',true);
select set_config('request.jwt.claims','{"session_id":"b2222222-bbbb-4222-8222-222222222222"}',true);
select pg_temp.case_assert(not private.jobin_service_receiving_read(),'receiving off by default');
select pg_temp.case_assert(private.jobin_service_receiving_set(true),'provider opts in');
select pg_temp.case_assert(private.jobin_service_receiving_read(),'own receiving preference');
select set_config('request.jwt.claim.sub','a1111111-1111-4111-8111-111111111111',true);
select set_config('request.jwt.claims','{"session_id":"a1111111-aaaa-4111-8111-111111111111"}',true);
select pg_temp.case_assert(not private.jobin_service_receiving_read(),'other account does not inherit consent');
select set_config('test.case.first',private.jobin_service_case_create('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',current_setting('test.case.payload')::jsonb)::text,true);
select set_config('test.case.id',current_setting('test.case.first')::jsonb->>'id',true);
select pg_temp.case_assert(private.jobin_service_case_create('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',current_setting('test.case.payload')::jsonb)=current_setting('test.case.first')::jsonb,'create retry not duplicated');
select pg_temp.case_expect($q$select private.jobin_service_case_create('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',jsonb_set(current_setting('test.case.payload')::jsonb,'{description}','"Different"'))$q$,'22023');
select pg_temp.case_assert(private.jobin_service_case_list('new',null,1)->0->>'role'='requester','requester list');
select pg_temp.case_assert(not(private.jobin_service_case_list('new',null,1)->0 ? 'request'),'list excludes private description');
select pg_temp.case_assert(private.jobin_service_case_list('all',current_setting('test.case.id')::uuid,1)='[]'::jsonb,'keyset page');
select pg_temp.case_expect($q$select private.jobin_service_case_transition(current_setting('test.case.id')::uuid,1,gen_random_uuid(),'begin_review')$q$,'42501');
select set_config('request.jwt.claim.sub','c3333333-3333-4333-8333-333333333333',true);
select set_config('request.jwt.claims','{"session_id":"c3333333-cccc-4333-8333-333333333333"}',true);
select pg_temp.case_assert(private.jobin_service_case_read(current_setting('test.case.id')::uuid) is null,'unrelated account cannot read');
select pg_temp.case_assert(private.jobin_service_case_list('all',null,20)='[]'::jsonb,'unrelated list empty');
select pg_temp.case_expect($q$select private.jobin_service_case_transition(current_setting('test.case.id')::uuid,1,gen_random_uuid(),'cancel')$q$,'42501');
select set_config('request.jwt.claim.sub','b2222222-2222-4222-8222-222222222222',true);
select set_config('request.jwt.claims','{"session_id":"b2222222-bbbb-4222-8222-222222222222"}',true);
select pg_temp.case_assert(private.jobin_service_case_read(current_setting('test.case.id')::uuid)=current_setting('test.case.first')::jsonb,'provider sees same case');
select pg_temp.case_assert(private.jobin_service_case_list('new',null,1)->0->>'role'='recipient','provider list');
select pg_temp.case_assert(private.jobin_service_case_transition(current_setting('test.case.id')::uuid,1,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','begin_review')->>'revision'='2','provider review');
select pg_temp.case_assert(private.jobin_service_case_transition(current_setting('test.case.id')::uuid,1,'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','begin_review')->>'revision'='2','transition retry');
select pg_temp.case_expect($q$select private.jobin_service_case_transition(current_setting('test.case.id')::uuid,1,gen_random_uuid(),'request_information')$q$,'40001');
select pg_temp.case_expect($q$select private.jobin_service_case_transition(current_setting('test.case.id')::uuid,2,gen_random_uuid(),'accept')$q$,'22023');
reset role;
insert into public.blocks(blocker_id,blocked_id) values('b2222222-2222-4222-8222-222222222222','a1111111-1111-4111-8111-111111111111');
set local role authenticated;
select pg_temp.case_assert(private.jobin_service_case_read(current_setting('test.case.id')::uuid) is null,'blocked provider read denied');
select pg_temp.case_assert(private.jobin_service_case_list('all',null,20)='[]'::jsonb,'blocked list empty');
select pg_temp.case_expect($q$select private.jobin_service_case_transition(current_setting('test.case.id')::uuid,2,gen_random_uuid(),'request_information')$q$,'42501');
select set_config('request.jwt.claim.sub','a1111111-1111-4111-8111-111111111111',true);
select set_config('request.jwt.claims','{"session_id":"a1111111-aaaa-4111-8111-111111111111"}',true);
select pg_temp.case_expect($q$select private.jobin_service_case_create(gen_random_uuid(),current_setting('test.case.payload')::jsonb)$q$,'42501');
reset role;
delete from public.blocks where blocker_id='b2222222-2222-4222-8222-222222222222' and blocked_id='a1111111-1111-4111-8111-111111111111';
set local role authenticated;
select pg_temp.case_assert(private.jobin_service_case_transition(current_setting('test.case.id')::uuid,2,gen_random_uuid(),'cancel')->>'status'='cancelled','customer cancels before quote');
select pg_temp.case_assert(private.jobin_service_case_list('closed',null,20)->0->>'status'='cancelled','closed filter');
select pg_temp.case_expect($q$select private.jobin_service_case_create('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',current_setting('test.case.payload')::jsonb)$q$,'40001');
reset role;
delete from auth.sessions where id='a1111111-aaaa-4111-8111-111111111111';
set local role authenticated;
select pg_temp.case_expect($q$select private.jobin_service_case_read(current_setting('test.case.id')::uuid)$q$,'42501');
reset role;
select pg_temp.case_assert((select count(*)=1 from private.jobin_service_cases),'one shared case');
select pg_temp.case_assert((select count(*)=3 from private.jobin_service_case_history),'three distinct history events');
-- Separate rate-limit cases after verifying the original lifecycle.
insert into auth.sessions values('a1111111-aaaa-4111-8111-111111111111','a1111111-1111-4111-8111-111111111111',null);
insert into auth.users(id,raw_user_meta_data) values
 ('d4444444-4444-4444-8444-444444444444','{"account_type":"company","display_name":"Second provider"}'),
 ('e5555555-5555-4555-8555-555555555555','{"account_type":"company","display_name":"Third provider"}');
insert into auth.sessions values
 ('d4444444-dddd-4444-8444-444444444444','d4444444-4444-4444-8444-444444444444',null),
 ('e5555555-eeee-4555-8555-555555555555','e5555555-5555-4555-8555-555555555555',null);
set local role authenticated;
select set_config('request.jwt.claim.sub','d4444444-4444-4444-8444-444444444444',true);
select set_config('request.jwt.claims','{"session_id":"d4444444-dddd-4444-8444-444444444444"}',true);
select pg_temp.case_assert(private.jobin_service_receiving_set(true),'second provider consents');
select set_config('request.jwt.claim.sub','e5555555-5555-4555-8555-555555555555',true);
select set_config('request.jwt.claims','{"session_id":"e5555555-eeee-4555-8555-555555555555"}',true);
select pg_temp.case_assert(private.jobin_service_receiving_set(true),'third provider consents');
select set_config('request.jwt.claim.sub','a1111111-1111-4111-8111-111111111111',true);
select set_config('request.jwt.claims','{"session_id":"a1111111-aaaa-4111-8111-111111111111"}',true);
select set_config('test.case.second',private.jobin_service_case_create('abababab-abab-4bab-8bab-abababababab',current_setting('test.case.payload')::jsonb)::text,true);
select pg_temp.case_expect($q$select private.jobin_service_case_create(gen_random_uuid(),current_setting('test.case.payload')::jsonb)$q$,'P0001');
select pg_temp.case_assert(private.jobin_service_case_create('abababab-abab-4bab-8bab-abababababab',current_setting('test.case.payload')::jsonb)=current_setting('test.case.second')::jsonb,'retry at pair limit succeeds');
select private.jobin_service_case_create(gen_random_uuid(),jsonb_set(current_setting('test.case.payload')::jsonb,'{recipientId}','"d4444444-4444-4444-8444-444444444444"'));
select private.jobin_service_case_create(gen_random_uuid(),jsonb_set(current_setting('test.case.payload')::jsonb,'{recipientId}','"d4444444-4444-4444-8444-444444444444"'));
select set_config('test.case.fifth',private.jobin_service_case_create('acacacac-acac-4cac-8cac-acacacacacac',jsonb_set(current_setting('test.case.payload')::jsonb,'{recipientId}','"e5555555-5555-4555-8555-555555555555"'))::text,true);
select pg_temp.case_expect($q$select private.jobin_service_case_create(gen_random_uuid(),jsonb_set(current_setting('test.case.payload')::jsonb,'{recipientId}','"e5555555-5555-4555-8555-555555555555"'))$q$,'P0001');
select pg_temp.case_assert(private.jobin_service_case_create('acacacac-acac-4cac-8cac-acacacacacac',jsonb_set(current_setting('test.case.payload')::jsonb,'{recipientId}','"e5555555-5555-4555-8555-555555555555"'))=current_setting('test.case.fifth')::jsonb,'retry at hour limit succeeds');
select set_config('request.jwt.claim.sub','b2222222-2222-4222-8222-222222222222',true);
select set_config('request.jwt.claims','{"session_id":"b2222222-bbbb-4222-8222-222222222222"}',true);
select pg_temp.case_assert(not private.jobin_service_receiving_set(false),'provider opts out');
select pg_temp.case_assert(private.jobin_service_case_read(current_setting('test.case.id')::uuid) is not null,'opt out does not erase existing cases');
select set_config('request.jwt.claim.sub','a1111111-1111-4111-8111-111111111111',true);
select set_config('request.jwt.claims','{"session_id":"a1111111-aaaa-4111-8111-111111111111"}',true);
select pg_temp.case_expect($q$select private.jobin_service_case_create(gen_random_uuid(),current_setting('test.case.payload')::jsonb)$q$,'42501');
reset role;
select pg_temp.case_assert((select count(*)=5 from private.jobin_service_cases),'no extra cases from rejected or duplicate requests');
select pg_temp.case_assert((select count(*)=7 from private.jobin_service_case_history),'no extra history from rejected or duplicate requests');
-- Test 24h cap with fixture-only historical creations outside the hourly window.
insert into private.jobin_service_cases(requester_id,recipient_id,creation_operation,request,status,created_at,updated_at)
select 'a1111111-1111-4111-8111-111111111111','b2222222-2222-4222-8222-222222222222',gen_random_uuid(),current_setting('test.case.payload')::jsonb,'cancelled',clock_timestamp()-interval '2 hours',clock_timestamp()-interval '2 hours'
from generate_series(1,15);
update private.jobin_service_cases set created_at=clock_timestamp()-interval '2 hours',updated_at=clock_timestamp()-interval '2 hours'
where requester_id='a1111111-1111-4111-8111-111111111111';
set local role authenticated;
select pg_temp.case_expect($q$select private.jobin_service_case_create(gen_random_uuid(),jsonb_set(current_setting('test.case.payload')::jsonb,'{recipientId}','"e5555555-5555-4555-8555-555555555555"'))$q$,'P0001');
reset role;
rollback;
