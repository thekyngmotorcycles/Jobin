savepoint legacy_transition;
-- Hosted legacy face fixture uses only the columns actually needed by the
-- transition. Do not copy phone, email or other legacy data.
insert into public.jcard_business_details(owner_id,business_handle,name) values
 ('a1111111-1111-4111-8111-111111111111','historic_business','Historical card');
insert into private.jobin_business_creation_pilot(actor_id) values('a1111111-1111-4111-8111-111111111111');
select pg_temp.bi_actor('a1111111-1111-4111-8111-111111111111','a1111111-aaaa-4111-8111-111111111111');
set local role authenticated;
select pg_temp.bi_ok(public.jobin_legacy_business_inventory()->'sources'->0->>'handle'='historic_business','own legacy card visible in inventory');
select pg_temp.bi_ok(public.jobin_legacy_business_inventory()->'plans'='[]'::jsonb,'no implicit migration');
select public.jobin_business_create('d4444444-4444-4444-8444-444444444444','Independent draft','independent_draft');
select public.jobin_business_edit('d4444444-4444-4444-8444-444444444444',1,'Independent draft','independent_draft','','Miami','FL','HVAC');
select pg_temp.bi_denied($q$select public.jobin_legacy_business_plan('company-account','d4444444-4444-4444-8444-444444444444',null)$q$);
select pg_temp.bi_denied($q$select public.jobin_legacy_business_plan('business-card','d1111111-1111-4111-8111-111111111111',null)$q$);
select pg_temp.bi_ok(public.jobin_legacy_business_plan('business-card','d4444444-4444-4444-8444-444444444444',null)=1,'explicit own source to draft');
select pg_temp.bi_ok(public.jobin_legacy_business_plan('business-card','d4444444-4444-4444-8444-444444444444',null)=1,'retry is idempotent');
select pg_temp.bi_ok(public.jobin_jcard_data('d4444444-4444-4444-8444-444444444444') is null,'proposal does not publish');
reset role;
insert into private.jobin_business_publication_pilot(company_id) values('d4444444-4444-4444-8444-444444444444');
set local role authenticated;
select pg_temp.bi_denied($q$select public.jobin_business_publish('d4444444-4444-4444-8444-444444444444',2)$q$);
select pg_temp.bi_actor('b2222222-2222-4222-8222-222222222222','b2222222-bbbb-4222-8222-222222222222');
select pg_temp.bi_ok(public.jobin_legacy_business_inventory()->'sources'='[]'::jsonb and public.jobin_legacy_business_inventory()->'plans'='[]'::jsonb,'other user cannot see plan');
select pg_temp.bi_denied($q$select public.jobin_legacy_business_plan('business-card','d4444444-4444-4444-8444-444444444444',null)$q$);
select pg_temp.bi_denied($q$select public.jobin_legacy_business_cancel('business-card',1)$q$);
reset role;
update public.jcard_business_details set name='Historical card edited' where owner_id='a1111111-1111-4111-8111-111111111111';
select pg_temp.bi_actor('a1111111-1111-4111-8111-111111111111','a1111111-aaaa-4111-8111-111111111111');
set local role authenticated;
select pg_temp.bi_ok((public.jobin_legacy_business_inventory()->'plans'->0->>'sourceChanged')::boolean,'changed legacy source flagged');
select pg_temp.bi_ok(public.jobin_legacy_business_cancel('business-card',1)=2,'explicit cancellation');
select pg_temp.bi_ok(public.jobin_business_publish('d4444444-4444-4444-8444-444444444444',2)=3,'cancelled plan permits independent pilot publication');
reset role;
select pg_temp.bi_ok(exists(select 1 from private.jobin_identity_handles where handle='historic_business' and subject_kind='legacy-business' and subject_id='a1111111-1111-4111-8111-111111111111'),'historical handle retained');
select pg_temp.bi_ok(exists(select 1 from public.jcard_business_details where owner_id='a1111111-1111-4111-8111-111111111111' and business_handle='historic_business'),'legacy face retained');
select pg_temp.bi_ok(exists(select 1 from public.profiles where id='c3333333-3333-4333-8333-333333333333' and login_user_id=id and identity_kind='account'),'legacy company login retained');
-- A legacy company login can plan its own company account as a separate source.
insert into auth.sessions(id,user_id,not_after) values('c3333333-cccc-4333-8333-333333333333','c3333333-3333-4333-8333-333333333333',null);
insert into private.jobin_workspace_pilot(actor_id) values('c3333333-3333-4333-8333-333333333333');
insert into private.jobin_business_creation_pilot(actor_id) values('c3333333-3333-4333-8333-333333333333');
select pg_temp.bi_actor('c3333333-3333-4333-8333-333333333333','c3333333-cccc-4333-8333-333333333333');
set local role authenticated;
select pg_temp.bi_ok(public.jobin_legacy_business_inventory()->'sources'->0->>'kind'='company-account','legacy company account recognized');
select public.jobin_business_create('d5555555-5555-4555-8555-555555555555','Legacy draft','legacy_draft');
select pg_temp.bi_ok(public.jobin_legacy_business_plan('company-account','d5555555-5555-4555-8555-555555555555',null)=1,'legacy account plan');
select pg_temp.bi_ok(public.jobin_panel_context('legacy-company',null)->>'kind'='legacy-company','legacy operational context still works');
reset role;
rollback to savepoint legacy_transition;
release savepoint legacy_transition;
