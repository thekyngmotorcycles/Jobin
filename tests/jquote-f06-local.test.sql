\set ON_ERROR_STOP on
begin;
create table auth.sessions(id uuid primary key,user_id uuid not null references auth.users(id),not_after timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$select current_setting('request.jwt.claims',true)::jsonb$$;
\ir ../supabase/security-review/jquote-drafts.sql
\ir ../supabase/security-review/jquote-library.sql
\ir ../supabase/security-review/jquote-service-cases.sql
\ir ../supabase/security-review/jquote-versions.sql
\ir ../supabase/security-review/jquote-rpc-candidate.sql
\ir ../supabase/security-review/jquote-f06-local-capabilities.sql
insert into auth.users(id,raw_user_meta_data) values
 ('a1111111-1111-4111-8111-111111111111','{"account_type":"personal","display_name":"Customer"}'),
 ('b2222222-2222-4222-8222-222222222222','{"account_type":"company","display_name":"Provider"}'),
 ('c3333333-3333-4333-8333-333333333333','{"account_type":"personal","display_name":"Other"}');
insert into auth.sessions values
 ('a1111111-aaaa-4111-8111-111111111111','a1111111-1111-4111-8111-111111111111',null),
 ('b2222222-bbbb-4222-8222-222222222222','b2222222-2222-4222-8222-222222222222',null),
 ('c3333333-cccc-4333-8333-333333333333','c3333333-3333-4333-8333-333333333333',null);
create function pg_temp.f06(ok boolean,label text) returns void language plpgsql as $$
begin if not coalesce(ok,false) then raise exception 'JQuote F06: %',label;end if;end $$;
create function pg_temp.f06_actor(actor text, sid text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub',actor,true);perform set_config('request.jwt.claims',jsonb_build_object('session_id',sid)::text,true);end $$;
create function pg_temp.f06_denied(statement text) returns void language plpgsql as $$
begin
 begin execute statement;exception when insufficient_privilege then return;end;
 raise exception 'Expected denial';
end $$;
select pg_temp.f06(not has_function_privilege('anon','public.jobin_service_case_list(text,uuid,integer)','execute'),'guest denied');
select pg_temp.f06(not has_function_privilege('service_role','public.jobin_quote_version_send(uuid,bigint,uuid,bigint,bigint,timestamptz,uuid)','execute'),'no service role wrapper');
select pg_temp.f06(not has_table_privilege('authenticated','private.jobin_service_cases','select'),'no raw case access');
select pg_temp.f06(not has_table_privilege('authenticated','private.jobin_quote_drafts','select'),'no raw draft access');
select set_config('test.f06.request','{"recipientId":"b2222222-2222-4222-8222-222222222222","kind":"repair","source":"inbox","description":"Synthetic repair","area":"City","availability":""}',true);
select set_config('test.f06.draft','{"recipientId":null,"caseId":null,"currency":"USD","lines":[{"id":1,"description":"Motor","quantity":"2","unit":"unidad","price":"350","showPrice":false}],"discount":"0","tax":"0","warranty":"","conditions":"","validity":"","warrantyPending":false,"conditionsPending":false}',true);
select set_config('test.f06.expiry',date_trunc('milliseconds',clock_timestamp()+interval '7 days')::text,true);
set local role authenticated;
select pg_temp.f06_actor('a1111111-1111-4111-8111-111111111111','a1111111-aaaa-4111-8111-111111111111');
select pg_temp.f06_denied($q$select public.jobin_service_case_create(gen_random_uuid(),current_setting('test.f06.request')::jsonb)$q$);
select pg_temp.f06_actor('b2222222-2222-4222-8222-222222222222','b2222222-bbbb-4222-8222-222222222222');
select pg_temp.f06(not public.jobin_service_receiving_read(),'provider preference starts off');
select pg_temp.f06(public.jobin_service_receiving_set(true),'provider explicitly opts in');
select set_config('test.f06.draft_id',public.jobin_quote_draft_save(gen_random_uuid(),null,null,current_setting('test.f06.draft')::jsonb)->>'id',true);
select pg_temp.f06(public.jobin_quote_draft_list(null,20)->0->>'id'=current_setting('test.f06.draft_id'),'private draft can reopen via list');
select pg_temp.f06(public.jobin_quote_library_save('module','1',0,gen_random_uuid(),'{"id":1,"name":"Módulo privado","fields":["price"],"archived":false,"entries":[]}')->>'revision'='1','store private catalog');
select pg_temp.f06(public.jobin_quote_library_save('template','private',0,gen_random_uuid(),'{"id":"private","name":"Plantilla privada","items":[{"label":"Motor","unit":"unidad","showPrice":false}],"warranty":false,"conditions":false}')->>'revision'='1','store private template');
select pg_temp.f06_actor('a1111111-1111-4111-8111-111111111111','a1111111-aaaa-4111-8111-111111111111');
select set_config('test.f06.case',public.jobin_service_case_create('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',current_setting('test.f06.request')::jsonb)->>'id',true);
select pg_temp.f06(public.jobin_service_case_create('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',current_setting('test.f06.request')::jsonb)->>'id'=current_setting('test.f06.case'),'same operation cannot duplicate case');
select pg_temp.f06(public.jobin_quote_draft_read(current_setting('test.f06.draft_id')::uuid) is null,'customer cannot read draft');
select pg_temp.f06(public.jobin_quote_library_read('module','1') is null and public.jobin_quote_library_read('template','private') is null,'customer cannot read library');
select pg_temp.f06_actor('b2222222-2222-4222-8222-222222222222','b2222222-bbbb-4222-8222-222222222222');
select pg_temp.f06(public.jobin_service_case_list('all',null,20)->0->>'id'=current_setting('test.f06.case'),'provider receives same case');
select pg_temp.f06(public.jobin_service_case_transition(current_setting('test.f06.case')::uuid,1,gen_random_uuid(),'begin_review')->>'status'='review','review transition');
select pg_temp.f06(public.jobin_quote_draft_list_for_case(current_setting('test.f06.case')::uuid,null,20)->0->>'id'=current_setting('test.f06.draft_id'),'saved draft is available to provider for binding');
select pg_temp.f06(public.jobin_quote_draft_save_for_case(gen_random_uuid(),current_setting('test.f06.draft_id')::uuid,1,current_setting('test.f06.case')::uuid,2,
 current_setting('test.f06.draft')::jsonb||jsonb_build_object('caseId',current_setting('test.f06.case'),'recipientId','a1111111-1111-4111-8111-111111111111'))->>'revision'='2','save same draft bound to case');
select set_config('test.f06.version',public.jobin_quote_version_send(current_setting('test.f06.case')::uuid,2,current_setting('test.f06.draft_id')::uuid,2,0,current_setting('test.f06.expiry')::timestamptz,gen_random_uuid())->>'id',true);
select pg_temp.f06_actor('c3333333-3333-4333-8333-333333333333','c3333333-cccc-4333-8333-333333333333');
select pg_temp.f06(public.jobin_service_case_read(current_setting('test.f06.case')::uuid) is null,'outsider cannot receive case');
select pg_temp.f06(public.jobin_quote_version_read(current_setting('test.f06.case')::uuid,current_setting('test.f06.version')::uuid) is null,'outsider cannot receive quote');
select pg_temp.f06_actor('a1111111-1111-4111-8111-111111111111','a1111111-aaaa-4111-8111-111111111111');
select pg_temp.f06(public.jobin_quote_version_list(current_setting('test.f06.case')::uuid,null,20)->0->>'id'=current_setting('test.f06.version'),'customer receives same version');
select pg_temp.f06((customer->>'total'='USD 700.00') and not(customer ? 'breakdown') and
 not(customer->'lines'->0 ? 'unitPrice') and not(customer->'lines'->0 ? 'amount'),'default customer shows only total')
 from (select public.jobin_quote_version_read(current_setting('test.f06.case')::uuid,current_setting('test.f06.version')::uuid)->'customer' customer) snapshot;
select pg_temp.f06(public.jobin_quote_version_decide(current_setting('test.f06.case')::uuid,current_setting('test.f06.version')::uuid,3,1,'accept',gen_random_uuid())->>'status'='accepted','customer accepts current version');
select pg_temp.f06_actor('b2222222-2222-4222-8222-222222222222','b2222222-bbbb-4222-8222-222222222222');
select pg_temp.f06(public.jobin_service_case_read(current_setting('test.f06.case')::uuid)->>'status'='accepted','provider sees decision after reopening');
select pg_temp.f06(public.jobin_quote_library_read('module','1')->'value'->>'name'='Módulo privado' and
 public.jobin_quote_library_read('template','private')->'value'->>'name'='Plantilla privada','library survives switching accounts');
select pg_temp.f06(public.jobin_quote_draft_save_for_case(gen_random_uuid(),current_setting('test.f06.draft_id')::uuid,2,current_setting('test.f06.case')::uuid,4,
 jsonb_set(current_setting('test.f06.draft')::jsonb,'{lines,0,showPrice}','true')||jsonb_build_object('caseId',current_setting('test.f06.case'),'recipientId','a1111111-1111-4111-8111-111111111111'))->>'revision'='3','provider selects disclosure for a subsequent revision');
select set_config('test.f06.version2',public.jobin_quote_version_send(current_setting('test.f06.case')::uuid,4,current_setting('test.f06.draft_id')::uuid,3,1,current_setting('test.f06.expiry')::timestamptz,gen_random_uuid())->>'id',true);
select pg_temp.f06_actor('a1111111-1111-4111-8111-111111111111','a1111111-aaaa-4111-8111-111111111111');
select pg_temp.f06(public.jobin_quote_version_read(current_setting('test.f06.case')::uuid,current_setting('test.f06.version2')::uuid)->'customer'->'lines'->0->>'unitPrice'='USD 350.00','opt-in prices appear only on new version');
select pg_temp.f06(not(public.jobin_quote_version_read(current_setting('test.f06.case')::uuid,current_setting('test.f06.version')::uuid)->'customer'->'lines'->0 ? 'unitPrice'),'prior accepted snapshot remains private');
select pg_temp.f06(public.jobin_quote_version_decide(current_setting('test.f06.case')::uuid,current_setting('test.f06.version2')::uuid,5,2,'reject',gen_random_uuid())->>'status'='rejected','customer rejects exact new version');
reset role;
\ir jquote-rollout-control.test.sql
\ir jclients-01.test.sql
rollback;
