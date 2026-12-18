-- Executed inside the existing disposable F06 transaction after rollout tests.
\ir ../supabase/security-review/jclients-01.sql
select pg_temp.f06(not has_function_privilege('anon','public.jobin_clients_available()','execute'),'CRM guest denied');
select pg_temp.f06(not has_function_privilege('service_role','public.jobin_clients_write(text,uuid,uuid,uuid,bigint,jsonb)','execute'),'CRM no service role');
select pg_temp.f06(not has_table_privilege('authenticated','private.jobin_clients','select'),'CRM tables private');
select pg_temp.f06(not has_table_privilege('authenticated','private.jobin_clients_pilot','insert'),'CRM cannot self activate');
select set_config('test.crm.id','d1111111-1111-4111-8111-111111111111',true);
select set_config('test.crm.task','d2222222-2222-4222-8222-222222222222',true);
select set_config('test.crm.op','d3333333-3333-4333-8333-333333333333',true);
set local role authenticated;
select pg_temp.f06_actor('b2222222-2222-4222-8222-222222222222','b2222222-bbbb-4222-8222-222222222222');
select pg_temp.f06(not public.jobin_clients_available(),'CRM closed by default');
select pg_temp.f06_denied($q$select public.jobin_clients_read('list',null,null,25,'','all',null,null)$q$);
reset role;
insert into private.jobin_clients_pilot values ('b2222222-2222-4222-8222-222222222222');
-- Give a second, independent eligible personal account access to prove isolation.
update public.account_preferences set professional_mode=true where profile_id='c3333333-3333-4333-8333-333333333333';
insert into private.jobin_clients_pilot values ('c3333333-3333-4333-8333-333333333333');
set local role authenticated;
select pg_temp.f06(public.jobin_clients_available() and not public.jobin_jquote_available(),'CRM independent from JQuote');
select pg_temp.f06_actor('b2222222-2222-4222-8222-222222222222','a1111111-aaaa-4111-8111-111111111111');
select pg_temp.f06(not public.jobin_clients_available(),'CRM rejects another account session');
select pg_temp.f06_actor('b2222222-2222-4222-8222-222222222222','b2222222-bbbb-4222-8222-222222222222');
select pg_temp.f06(public.jobin_clients_write('create',current_setting('test.crm.op')::uuid,current_setting('test.crm.id')::uuid,current_setting('test.crm.id')::uuid,null,
 '{"name":"Synthetic customer","contact":"test@example.invalid","state":"prospect"}')->>'revision'='1','CRM create');
select pg_temp.f06(public.jobin_clients_write('create',current_setting('test.crm.op')::uuid,current_setting('test.crm.id')::uuid,current_setting('test.crm.id')::uuid,null,
 '{"name":"Synthetic customer","contact":"test@example.invalid","state":"prospect"}')->>'revision'='1','CRM retry');
do $crm$ begin
 begin perform public.jobin_clients_write('create',current_setting('test.crm.op')::uuid,current_setting('test.crm.id')::uuid,current_setting('test.crm.id')::uuid,null,
 '{"name":"Changed","contact":"test@example.invalid","state":"prospect"}'); raise exception 'Expected changed replay rejection';
 exception when invalid_parameter_value then null; end;
end $crm$;
select pg_temp.f06(jsonb_array_length(public.jobin_clients_read('list',null,null,25,'synthetic','all',null,null)->'items')=1,'CRM search and no duplicate');
select pg_temp.f06(not(public.jobin_clients_read('list',null,null,25,'','all',null,null)->'items'->0 ? 'contact'),'CRM summary omits contact');
select pg_temp.f06(public.jobin_clients_read('detail',current_setting('test.crm.id')::uuid,null,20,'','all',null,null)->>'contact'='test@example.invalid','CRM reopen persisted detail');
select pg_temp.f06(public.jobin_clients_write('update',gen_random_uuid(),current_setting('test.crm.id')::uuid,current_setting('test.crm.id')::uuid,1,
 '{"name":"Synthetic customer","contact":"test@example.invalid","state":"client"}')->>'revision'='2','CRM prospect conversion');
do $crm$ begin
 begin perform public.jobin_clients_write('update',gen_random_uuid(),current_setting('test.crm.id')::uuid,current_setting('test.crm.id')::uuid,1,
 '{"name":"Stale","contact":"","state":"client"}'); raise exception 'Expected stale revision rejection';
 exception when serialization_failure then null; end;
end $crm$;
select pg_temp.f06(public.jobin_clients_write('task_create',gen_random_uuid(),current_setting('test.crm.task')::uuid,current_setting('test.crm.id')::uuid,null,
 '{"title":"Follow up","dueDay":"2026-12-18","completed":false}')->>'revision'='1','CRM follow-up');
select pg_temp.f06(jsonb_array_length(public.jobin_clients_read('agenda',null,null,20,'','dated','2026-12-17','2026-12-23')->'items')=1,'CRM agenda same task');
select pg_temp.f06_denied($q$select public.jobin_clients_write('case_link',gen_random_uuid(),current_setting('test.f06.case')::uuid,current_setting('test.crm.id')::uuid,2,'{}')$q$);
select pg_temp.f06_actor('c3333333-3333-4333-8333-333333333333','c3333333-cccc-4333-8333-333333333333');
select pg_temp.f06(public.jobin_clients_available(),'CRM second authorized scope');
select pg_temp.f06_denied($q$select public.jobin_clients_read('tasks',current_setting('test.crm.id')::uuid,null,20,'','all',null,null)$q$);
select pg_temp.f06_denied($q$select public.jobin_clients_write('task_update',gen_random_uuid(),current_setting('test.crm.task')::uuid,current_setting('test.crm.id')::uuid,1,'{"title":"Other","dueDay":null,"completed":true}')$q$);
select pg_temp.f06(public.jobin_clients_read('detail',current_setting('test.crm.id')::uuid,null,20,'','all',null,null) is null,'CRM cross-account detail denied');
select pg_temp.f06(jsonb_array_length(public.jobin_clients_read('agenda',null,null,20,'','dated','2026-12-17','2026-12-23')->'items')=0,'CRM cross-account tasks hidden');
select pg_temp.f06_denied($q$select public.jobin_clients_write('delete',gen_random_uuid(),current_setting('test.crm.id')::uuid,current_setting('test.crm.id')::uuid,2,'{}')$q$);
reset role;
update private.jobin_jquote_rollout set mode='pilot' where singleton;
set local role authenticated;
select pg_temp.f06_actor('b2222222-2222-4222-8222-222222222222','b2222222-bbbb-4222-8222-222222222222');
select pg_temp.f06(public.jobin_clients_write('case_link',gen_random_uuid(),current_setting('test.f06.case')::uuid,current_setting('test.crm.id')::uuid,2,'{}')->>'revision'='3','CRM link existing received case');
select pg_temp.f06(public.jobin_clients_read('cases',current_setting('test.crm.id')::uuid,null,20,'','all',null,null)->'items'->0->>'id'=current_setting('test.f06.case'),'CRM original case projection');
select pg_temp.f06(not(public.jobin_clients_read('cases',current_setting('test.crm.id')::uuid,null,20,'','all',null,null)->'items'->0 ? 'customer'),'CRM never copies quote amounts');
select pg_temp.f06(public.jobin_clients_write('task_update',gen_random_uuid(),current_setting('test.crm.task')::uuid,current_setting('test.crm.id')::uuid,1,
 '{"title":"Follow up","dueDay":"2026-12-19","completed":true}')->>'revision'='2','CRM complete task');
select pg_temp.f06(jsonb_array_length(public.jobin_clients_read('agenda',null,null,20,'','dated','2026-12-17','2026-12-23')->'items')=0,'CRM agenda excludes completed');
select pg_temp.f06(jsonb_array_length(public.jobin_clients_read('history',current_setting('test.crm.id')::uuid,null,20,'','all',null,null)->'items')=5,'CRM trace without retry duplication');
select pg_temp.f06(public.jobin_clients_write('update',gen_random_uuid(),current_setting('test.crm.id')::uuid,current_setting('test.crm.id')::uuid,3,
 '{"name":"Synthetic customer","contact":"test@example.invalid","state":"archived"}')->>'revision'='4','CRM archive');
select pg_temp.f06(jsonb_array_length(public.jobin_clients_read('list',null,null,25,'','all',null,null)->'items')=0,'CRM archived excluded');
select pg_temp.f06(public.jobin_clients_write('delete',gen_random_uuid(),current_setting('test.crm.id')::uuid,current_setting('test.crm.id')::uuid,4,'{}')->>'revision'='5','CRM purge');
select pg_temp.f06(public.jobin_clients_read('detail',current_setting('test.crm.id')::uuid,null,20,'','all',null,null) is null,'CRM removed');
select pg_temp.f06(public.jobin_service_case_read(current_setting('test.f06.case')::uuid) is not null,'CRM purge preserves JQuote');
select pg_temp.f06_denied($q$select public.jobin_clients_write('create',current_setting('test.crm.op')::uuid,current_setting('test.crm.id')::uuid,current_setting('test.crm.id')::uuid,null,
 '{"name":"Synthetic customer","contact":"test@example.invalid","state":"prospect"}')$q$);
reset role;
delete from private.jobin_clients_pilot where owner_id='b2222222-2222-4222-8222-222222222222';
set local role authenticated;
select pg_temp.f06(not public.jobin_clients_available(),'CRM revocation');
select pg_temp.f06_denied($q$select public.jobin_clients_read('list',null,null,25,'','all',null,null)$q$);
reset role;
update private.jobin_jquote_rollout set mode='off' where singleton;
