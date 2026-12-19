-- Nested savepoint: reuse the reviewed company case without changing the
-- enclosing receipt/transition tests. Customer uses the original RPCs.
savepoint company_quote_editor;
set local role authenticated;
select pg_temp.bi_actor('a1111111-1111-4111-8111-111111111111','a1111111-aaaa-4111-8111-111111111111');
select set_config('test.identity.quote_draft','{"recipientId":null,"caseId":null,"currency":"USD","lines":[{"id":1,"description":"Motor","quantity":"2","unit":"unidad","price":"350","showPrice":false}],"discount":"0","tax":"0","warranty":"","conditions":"","validity":"","warrantyPending":false,"conditionsPending":false}',true);
select set_config('test.identity.company_draft',public.jobin_company_quote_draft_save('d1111111-1111-4111-8111-111111111111','e3333333-aaaa-4333-8333-333333333333',null,null,current_setting('test.identity.quote_draft')::jsonb)->>'id',true);
select pg_temp.bi_ok(public.jobin_company_quote_draft_save('d1111111-1111-4111-8111-111111111111','e3333333-aaaa-4333-8333-333333333333',null,null,current_setting('test.identity.quote_draft')::jsonb)->>'id'=current_setting('test.identity.company_draft'),'draft idempotent');
select pg_temp.bi_ok(public.jobin_quote_draft_read(current_setting('test.identity.company_draft')::uuid) is null,'personal draft cannot read company draft');
select pg_temp.bi_ok(public.jobin_company_quote_draft_read('d2222222-2222-4222-8222-222222222222',current_setting('test.identity.company_draft')::uuid) is null,'other company cannot read draft');
select pg_temp.bi_ok(public.jobin_company_quote_library_save('d1111111-1111-4111-8111-111111111111','module','1',0,gen_random_uuid(),'{"id":1,"name":"Company module","fields":["price"],"archived":false,"entries":[]}')->>'revision'='1','shared catalog saved');
select pg_temp.bi_ok(public.jobin_company_quote_library_save('d1111111-1111-4111-8111-111111111111','template','private',0,gen_random_uuid(),'{"id":"private","name":"Company template","items":[{"label":"Motor","unit":"unidad","showPrice":false}],"warranty":false,"conditions":false}')->>'revision'='1','shared template saved');
select pg_temp.bi_ok(public.jobin_quote_library_read('module','1') is null and public.jobin_company_quote_library_read('d2222222-2222-4222-8222-222222222222','module','1') is null,'catalog isolated');
select pg_temp.bi_ok(public.jobin_company_quote_draft_list_for_case('d1111111-1111-4111-8111-111111111111',current_setting('test.identity.quote_case')::uuid,null,25)->0->>'id'=current_setting('test.identity.company_draft'),'existing draft picker');
select pg_temp.bi_ok(public.jobin_company_quote_draft_save_for_case('d1111111-1111-4111-8111-111111111111',gen_random_uuid(),current_setting('test.identity.company_draft')::uuid,1,current_setting('test.identity.quote_case')::uuid,2,
 current_setting('test.identity.quote_draft')::jsonb||jsonb_build_object('caseId',current_setting('test.identity.quote_case'),'recipientId','b2222222-2222-4222-8222-222222222222'))->>'revision'='2','bind draft to actual case');
select pg_temp.bi_denied($q$select public.jobin_company_quote_version_send('d2222222-2222-4222-8222-222222222222',current_setting('test.identity.quote_case')::uuid,2,current_setting('test.identity.company_draft')::uuid,2,0,date_trunc('milliseconds',now()+interval '7 days'),gen_random_uuid())$q$);
select set_config('test.identity.company_version',public.jobin_company_quote_version_send('d1111111-1111-4111-8111-111111111111',current_setting('test.identity.quote_case')::uuid,2,current_setting('test.identity.company_draft')::uuid,2,0,date_trunc('milliseconds',now()+interval '7 days'),'e4444444-aaaa-4444-8444-444444444444')->>'id',true);
select pg_temp.bi_ok(public.jobin_company_quote_version_send('d1111111-1111-4111-8111-111111111111',current_setting('test.identity.quote_case')::uuid,2,current_setting('test.identity.company_draft')::uuid,2,0,date_trunc('milliseconds',now()+interval '7 days'),'e4444444-aaaa-4444-8444-444444444444')->>'id'=current_setting('test.identity.company_version'),'send retry no duplicate');
select pg_temp.bi_actor('b2222222-2222-4222-8222-222222222222','b2222222-bbbb-4222-8222-222222222222');
select pg_temp.bi_ok(public.jobin_quote_version_read(current_setting('test.identity.quote_case')::uuid,current_setting('test.identity.company_version')::uuid)->'customer'->>'total'='USD 700.00','customer gets exact original snapshot total');
select pg_temp.bi_ok(not(public.jobin_quote_version_read(current_setting('test.identity.quote_case')::uuid,current_setting('test.identity.company_version')::uuid)->'customer'->'lines'->0 ? 'unitPrice'),'hidden price retained');
select pg_temp.bi_denied($q$select public.jobin_company_quote_draft_read('d1111111-1111-4111-8111-111111111111',current_setting('test.identity.company_draft')::uuid)$q$);
select pg_temp.bi_ok(public.jobin_quote_version_decide(current_setting('test.identity.quote_case')::uuid,current_setting('test.identity.company_version')::uuid,3,1,'accept',gen_random_uuid())->>'status'='accepted','client accepts actual company version');
select pg_temp.bi_actor('a1111111-1111-4111-8111-111111111111','a1111111-aaaa-4111-8111-111111111111');
select pg_temp.bi_ok(public.jobin_company_quote_version_list('d1111111-1111-4111-8111-111111111111',current_setting('test.identity.quote_case')::uuid,null,25)->0->>'status'='accepted','company sees accepted version');
reset role;
select pg_temp.bi_ok(exists(select 1 from private.jobin_service_case_history where case_id=current_setting('test.identity.quote_case')::uuid and action='quote_send' and actor_id='a1111111-1111-4111-8111-111111111111'),'send history human not company');
select pg_temp.bi_ok(not has_function_privilege('authenticated','private.jobin_quote_draft_save_as(uuid,uuid,uuid,bigint,jsonb)','execute'),'internal scope inaccessible');
rollback to savepoint company_quote_editor;
release savepoint company_quote_editor;
