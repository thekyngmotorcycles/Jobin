-- Use the existing JQuote schema and RPCs in the canonical identity transaction.
-- No hosted rollout is changed, and no provider/service is contacted.
savepoint company_quote;
-- Fixture prerequisites: the terminal employer-link revocation scenario
-- must run later. Do not bypass or restore a revoked session in application SQL.
select pg_temp.bi_ok(exists(select 1 from auth.sessions where id='a1111111-aaaa-4111-8111-111111111111' and user_id='a1111111-1111-4111-8111-111111111111'),'owner fixture session is active before JQuote');
select pg_temp.bi_ok(not exists(select 1 from auth.sessions where id='f4444444-aaaa-4444-8444-444444444444'),'sales fixture session not yet created');
select pg_temp.bi_actor('a1111111-1111-4111-8111-111111111111','a1111111-aaaa-4111-8111-111111111111');
set local role authenticated;
select pg_temp.bi_ok(not public.jobin_company_quote_available('d1111111-1111-4111-8111-111111111111'),'rollout off');
select pg_temp.bi_denied($q$select public.jobin_company_quote_receiving('d1111111-1111-4111-8111-111111111111',true)$q$);
reset role;
update private.jobin_jquote_rollout set mode='pilot' where singleton;
insert into private.jobin_jquote_pilot_accounts(profile_id) values
 ('a1111111-1111-4111-8111-111111111111'),('b2222222-2222-4222-8222-222222222222'),
 ('d1111111-1111-4111-8111-111111111111'),('d2222222-2222-4222-8222-222222222222'),
 ('f4444444-4444-4444-8444-444444444444');
set local role authenticated;
select pg_temp.bi_ok(not public.jobin_company_quote_available('d1111111-1111-4111-8111-111111111111'),'company pilot separately required');
reset role;
insert into private.jobin_company_quote_case_pilot(company_id) values('d1111111-1111-4111-8111-111111111111'),('d2222222-2222-4222-8222-222222222222');
set local role authenticated;
select pg_temp.bi_ok(public.jobin_company_quote_available('d1111111-1111-4111-8111-111111111111'),'company explicit capability');
select pg_temp.bi_ok(not public.jobin_company_quote_receiving('d1111111-1111-4111-8111-111111111111',null),'reception starts off');
select pg_temp.bi_ok(public.jobin_company_quote_receiving('d1111111-1111-4111-8111-111111111111',true),'company consents');
select pg_temp.bi_ok(not public.jobin_company_quote_receiving('d2222222-2222-4222-8222-222222222222',null),'independent company consent');
select pg_temp.bi_actor('b2222222-2222-4222-8222-222222222222','b2222222-bbbb-4222-8222-222222222222');
select set_config('test.identity.quote_request','{"recipientId":"d1111111-1111-4111-8111-111111111111","kind":"repair","source":"inbox","description":"Synthetic repair","area":"City","availability":""}',true);
select set_config('test.identity.quote_case',public.jobin_service_case_create('e1111111-aaaa-4111-8111-111111111111',current_setting('test.identity.quote_request')::jsonb)->>'id',true);
select pg_temp.bi_ok(public.jobin_service_case_read(current_setting('test.identity.quote_case')::uuid)->>'requesterId'=auth.uid()::text,'existing customer path');
select pg_temp.bi_denied($q$select public.jobin_company_quote_case_list('d1111111-1111-4111-8111-111111111111','all',null,25)$q$);
select pg_temp.bi_actor('a1111111-1111-4111-8111-111111111111','a1111111-aaaa-4111-8111-111111111111');
select pg_temp.bi_ok(public.jobin_service_case_read(current_setting('test.identity.quote_case')::uuid) is null,'personal inbox cannot read company case');
select pg_temp.bi_ok(jsonb_array_length(public.jobin_company_quote_case_list('d1111111-1111-4111-8111-111111111111','new',null,25))=1,'company inbox receives existing case');
select pg_temp.bi_ok(public.jobin_company_quote_case_list('d2222222-2222-4222-8222-222222222222','all',null,25)='[]'::jsonb,'second company separate');
select pg_temp.bi_ok(public.jobin_company_quote_case_read('d2222222-2222-4222-8222-222222222222',current_setting('test.identity.quote_case')::uuid) is null,'cross-company read denied');
select pg_temp.bi_denied($q$select public.jobin_company_quote_case_transition('d2222222-2222-4222-8222-222222222222',current_setting('test.identity.quote_case')::uuid,1,gen_random_uuid(),'begin_review')$q$);
select pg_temp.bi_ok(public.jobin_company_quote_case_transition('d1111111-1111-4111-8111-111111111111',current_setting('test.identity.quote_case')::uuid,1,'e2222222-aaaa-4222-8222-222222222222','begin_review')->>'status'='review','existing transition reused');
select pg_temp.bi_ok(public.jobin_company_quote_case_transition('d1111111-1111-4111-8111-111111111111',current_setting('test.identity.quote_case')::uuid,1,'e2222222-aaaa-4222-8222-222222222222','begin_review')->>'revision'='2','idempotent retry');
reset role;
select pg_temp.bi_ok(exists(select 1 from private.jobin_service_case_history where case_id=current_setting('test.identity.quote_case')::uuid and revision=2 and actor_id='a1111111-1111-4111-8111-111111111111'),'human actor preserved');
\ir identity-company-quote-editor-01.test.sql
insert into auth.sessions(id,user_id,not_after) values('f4444444-aaaa-4444-8444-444444444444','f4444444-4444-4444-8444-444444444444',null);
insert into private.jobin_workspace_pilot(actor_id) values('f4444444-4444-4444-8444-444444444444');
set local role authenticated;
select public.jobin_workspace_member_change('d1111111-1111-4111-8111-111111111111','f4444444-4444-4444-8444-444444444444','invite','sales',null);
select pg_temp.bi_actor('f4444444-4444-4444-8444-444444444444','f4444444-aaaa-4444-8444-444444444444');
select public.jobin_workspace_member_change('d1111111-1111-4111-8111-111111111111','f4444444-4444-4444-8444-444444444444','accept',null,1);
select pg_temp.bi_ok(public.jobin_company_quote_case_transition('d1111111-1111-4111-8111-111111111111',current_setting('test.identity.quote_case')::uuid,2,gen_random_uuid(),'request_information')->>'status'='information','sales staff manages same case');
select pg_temp.bi_actor('a1111111-1111-4111-8111-111111111111','a1111111-aaaa-4111-8111-111111111111');
select public.jobin_workspace_member_change('d1111111-1111-4111-8111-111111111111','f4444444-4444-4444-8444-444444444444','revoke',null,2);
select pg_temp.bi_actor('f4444444-4444-4444-8444-444444444444','f4444444-aaaa-4444-8444-444444444444');
select pg_temp.bi_ok(not public.jobin_company_quote_available('d1111111-1111-4111-8111-111111111111'),'revoked salesperson capability false');
select pg_temp.bi_denied($q$select public.jobin_company_quote_case_read('d1111111-1111-4111-8111-111111111111',current_setting('test.identity.quote_case')::uuid)$q$);
select pg_temp.bi_actor('b2222222-2222-4222-8222-222222222222','b2222222-bbbb-4222-8222-222222222222');
select pg_temp.bi_ok(public.jobin_service_case_transition(current_setting('test.identity.quote_case')::uuid,3,gen_random_uuid(),'cancel')->>'status'='cancelled','original requester transition retained');
reset role;
delete from auth.sessions where id='a1111111-aaaa-4111-8111-111111111111';
select pg_temp.bi_actor('a1111111-1111-4111-8111-111111111111','a1111111-aaaa-4111-8111-111111111111');
set local role authenticated;
select pg_temp.bi_ok(not public.jobin_company_quote_available('d1111111-1111-4111-8111-111111111111'),'revoked owner session cannot access JQuote');
select pg_temp.bi_denied($q$select public.jobin_company_quote_case_list('d1111111-1111-4111-8111-111111111111','all',null,25)$q$);
reset role;
rollback to savepoint company_quote;
release savepoint company_quote;
