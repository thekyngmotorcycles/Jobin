-- Complete candidate create/edit/publish path, only disposable database.
-- Roll back fixture state so the existing integration scenarios stay intact.
savepoint company_management;
select pg_temp.bi_actor('a1111111-1111-4111-8111-111111111111','a1111111-aaaa-4111-8111-111111111111');
set local role authenticated;
select pg_temp.bi_denied($q$select public.jobin_business_create('d4444444-4444-4444-8444-444444444444','New company','new_company')$q$);
reset role;
insert into private.jobin_business_creation_pilot(actor_id) values('a1111111-1111-4111-8111-111111111111');
set local role authenticated;
select pg_temp.bi_ok(public.jobin_business_create('d4444444-4444-4444-8444-444444444444','New company','new_company')='d4444444-4444-4444-8444-444444444444','real authenticated creation API');
select public.jobin_business_create('d5555555-5555-4555-8555-555555555555','Other company','other_company');
select public.jobin_business_create('d4444444-4444-4444-8444-444444444444','New company','new_company');
select pg_temp.bi_collision($q$select public.jobin_business_create('d6666666-6666-4666-8666-666666666666','Duplicate','legacy_company')$q$);
select pg_temp.bi_ok(jsonb_array_length(public.jobin_business_management_page(null,25)->'items')=4,'existing two active businesses and two new drafts');
select pg_temp.bi_ok(public.jobin_jcard_data('d4444444-4444-4444-8444-444444444444') is null,'draft not public');
select pg_temp.bi_ok(public.jobin_business_edit('d4444444-4444-4444-8444-444444444444',1,'New display','new_handle','Description','Miami','FL','HVAC')=2,'draft edit');
select pg_temp.bi_denied($q$select public.jobin_business_publish('d4444444-4444-4444-8444-444444444444',2)$q$);
select pg_temp.bi_actor('b2222222-2222-4222-8222-222222222222','b2222222-bbbb-4222-8222-222222222222');
select pg_temp.bi_ok(jsonb_array_length(public.jobin_business_management_page(null,25)->'items')=0,'unrelated drafts private');
select pg_temp.bi_denied($q$select public.jobin_business_edit('d4444444-4444-4444-8444-444444444444',2,'Takeover','new_handle','','','','HVAC')$q$);
reset role;
select pg_temp.bi_ok((select count(*)=4 from auth.users),'no extra auth account');
insert into private.jobin_business_publication_pilot(company_id) values('d4444444-4444-4444-8444-444444444444');
select pg_temp.bi_actor('a1111111-1111-4111-8111-111111111111','a1111111-aaaa-4111-8111-111111111111');
set local role authenticated;
select pg_temp.bi_ok(public.jobin_business_publish('d4444444-4444-4444-8444-444444444444',2)=3,'explicit pilot publication');
select pg_temp.bi_ok(public.jobin_jcard_data('d4444444-4444-4444-8444-444444444444')->>'handle'='new_handle','public profile same stable ID');
select pg_temp.bi_ok(jsonb_array_length(public.jobin_workspace_list(null,25)->'items')=3,'new active company available for selection');
select pg_temp.bi_denied($q$select public.jobin_business_edit('d4444444-4444-4444-8444-444444444444',3,'New display','changed_handle','Description','Miami','FL','HVAC')$q$);
select pg_temp.bi_ok(public.jobin_business_edit('d4444444-4444-4444-8444-444444444444',3,'New public display','new_handle','Updated','Miami','FL','HVAC')=4,'edit public display without rewriting identity');
do $$begin
 begin perform public.jobin_business_edit('d4444444-4444-4444-8444-444444444444',3,'Stale','new_handle','','Miami','FL','HVAC');
 exception when serialization_failure then return;end;raise exception 'Expected stale revision denial';
end$$;
reset role;
select pg_temp.bi_ok(not exists(select 1 from public.company_verifications where company_id='d4444444-4444-4444-8444-444444444444'),'publication is not verification');
select pg_temp.bi_ok((select legal_name='New company' from public.companies where profile_id='d4444444-4444-4444-8444-444444444444'),'legal name unchanged by display edit');
rollback to savepoint company_management;
release savepoint company_management;
