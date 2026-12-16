-- Included in the existing F06 transaction, with persisted synthetic records
-- and exact actor/session helpers. Everything is rolled back by the caller.
\ir ../supabase/security-review/jquote-rollout-control.sql
\ir ../supabase/security-review/jquote-fix-01.sql
select pg_temp.f06(not has_function_privilege('anon','public.jobin_service_client_overview()','execute'),'guest cannot read client overview');
select pg_temp.f06(not has_function_privilege('service_role','public.jobin_service_client_overview()','execute'),'service role cannot read client overview');
select pg_temp.f06(not has_function_privilege('anon','public.jobin_jquote_available()','execute'),'guest cannot check capability');
select pg_temp.f06(not has_function_privilege('service_role','public.jobin_jquote_available()','execute'),'service role cannot check capability');
select pg_temp.f06(not has_table_privilege('authenticated','private.jobin_jquote_rollout','select'),'rollout table is private');
select pg_temp.f06(not has_table_privilege('authenticated','private.jobin_jquote_pilot_accounts','insert'),'clients cannot add pilot participants');

set local role authenticated;
select pg_temp.f06_actor('b2222222-2222-4222-8222-222222222222','b2222222-bbbb-4222-8222-222222222222');
select pg_temp.f06(not public.jobin_jquote_available(),'initial off returns false');
select pg_temp.f06_denied($q$select public.jobin_service_case_list('all',null,20)$q$);
select pg_temp.f06_denied($q$select public.jobin_service_receiving_set(false)$q$);
select pg_temp.f06_denied($q$select public.jobin_service_client_overview()$q$);
reset role;

insert into private.jobin_jquote_pilot_accounts(profile_id)
values ('a1111111-1111-4111-8111-111111111111'),('b2222222-2222-4222-8222-222222222222');
update private.jobin_jquote_rollout set mode='pilot' where singleton;
set local role authenticated;
select pg_temp.f06(public.jobin_jquote_available(),'listed provider can open');
select pg_temp.f06(public.jobin_service_receiving_read(),'off preserved saved consent');
select pg_temp.f06(public.jobin_service_case_read(current_setting('test.f06.case')::uuid) is not null,'pilot participant can read existing case');
select pg_temp.f06(jsonb_array_length(public.jobin_service_case_list('recipient:all',null,20))=1 and jsonb_array_length(public.jobin_service_case_list('requester:all',null,20))=0,'provider directional list');
select pg_temp.f06(public.jobin_service_client_overview()->>'requested'='0','provider client overview excludes received cases');
select pg_temp.f06_actor('a1111111-1111-4111-8111-111111111111','a1111111-aaaa-4111-8111-111111111111');
select pg_temp.f06(jsonb_array_length(public.jobin_service_case_list('requester:closed',null,20))=1 and jsonb_array_length(public.jobin_service_case_list('recipient:all',null,20))=0,'client directional list');
select pg_temp.f06(summary->>'requested'='1' and summary->>'quoted'='1' and summary->>'rejected'='1' and summary->>'pending'='0' and summary->>'accepted'='0' and jsonb_array_length(summary->'recent')=1 and summary->'recent'->0->>'id'=current_setting('test.f06.case') and not(summary->'recent'->0 ? 'customer'),'summary counts cases not versions and protects snapshot')
 from (select public.jobin_service_client_overview() summary) overview;
select pg_temp.f06_actor('c3333333-3333-4333-8333-333333333333','c3333333-cccc-4333-8333-333333333333');
select pg_temp.f06(not public.jobin_jquote_available(),'outsider not allowlisted');
select pg_temp.f06_denied($q$select public.jobin_service_client_overview()$q$);
select pg_temp.f06_actor('b2222222-2222-4222-8222-222222222222','a1111111-aaaa-4111-8111-111111111111');
select pg_temp.f06(not public.jobin_jquote_available(),'allowlisted account still needs its own session');
reset role;

update private.jobin_jquote_rollout set mode='on' where singleton;
set local role authenticated;
select pg_temp.f06_actor('c3333333-3333-4333-8333-333333333333','c3333333-cccc-4333-8333-333333333333');
select pg_temp.f06(public.jobin_jquote_available(),'on permits eligible outsider to open their own workspace');
select pg_temp.f06(public.jobin_service_case_read(current_setting('test.f06.case')::uuid) is null,'on never shares another participant case');
reset role;

update private.jobin_jquote_rollout set mode='off' where singleton;
select pg_temp.f06(exists(select 1 from private.jobin_service_cases where id=current_setting('test.f06.case')::uuid),'off does not remove the case');
set local role authenticated;
select pg_temp.f06_actor('b2222222-2222-4222-8222-222222222222','b2222222-bbbb-4222-8222-222222222222');
select pg_temp.f06(not public.jobin_jquote_available(),'paused provider goes back to preview');
reset role;
