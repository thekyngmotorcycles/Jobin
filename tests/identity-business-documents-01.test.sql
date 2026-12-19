-- Disposable Storage metadata fixture, not a Storage HTTP service.
-- Run before other scenarios alter membership revisions.
select pg_temp.bi_actor('a1111111-1111-4111-8111-111111111111','a1111111-aaaa-4111-8111-111111111111');
-- Deliberately introduce permissive legacy policies to test the boundary.
create policy identity_test_broad_read on storage.objects for select to authenticated using(true);
create policy identity_test_broad_insert on storage.objects for insert to authenticated with check(true);
create policy identity_test_broad_update on storage.objects for update to authenticated using(true) with check(true);
create policy identity_test_broad_delete on storage.objects for delete to authenticated using(true);
set local role authenticated;
insert into storage.objects(bucket_id,name) values
 ('professional-certificates','business/d1111111-1111-4111-8111-111111111111/e1111111-1111-4111-8111-111111111111.pdf'),
 ('company-documents','business/d1111111-1111-4111-8111-111111111111/e2222222-2222-4222-8222-222222222222.pdf'),
 ('professional-certificates','a1111111-1111-4111-8111-111111111111/personal.pdf');
select pg_temp.bi_denied($q$insert into storage.objects(bucket_id,name) values('company-documents','business/invalid/file.pdf')$q$);
select set_config('test.identity.doc_request',public.jobin_company_request_verification('d1111111-1111-4111-8111-111111111111','Electrical','Miami','FL')::text,true);
select set_config('test.identity.doc',public.jobin_company_attach_document('d1111111-1111-4111-8111-111111111111',current_setting('test.identity.doc_request')::uuid,'license','business/d1111111-1111-4111-8111-111111111111/e2222222-2222-4222-8222-222222222222.pdf','Authority','ABC',null)::text,true);
select set_config('test.identity.credential',public.jobin_company_submit_credential('d1111111-1111-4111-8111-111111111111','pintor','business/d1111111-1111-4111-8111-111111111111/e1111111-1111-4111-8111-111111111111.pdf')::text,true);
select pg_temp.bi_denied($q$select public.jobin_company_submit_credential('d2222222-2222-4222-8222-222222222222','pintor','business/d1111111-1111-4111-8111-111111111111/e1111111-1111-4111-8111-111111111111.pdf')$q$);
select pg_temp.bi_ok(public.jobin_company_document_requests('d2222222-2222-4222-8222-222222222222','document',null,25)->'items'='[]'::jsonb,'same owner other company has no docs');
select pg_temp.bi_ok(public.jobin_company_document_requests('d1111111-1111-4111-8111-111111111111','document',null,25)->'items'->0->>'id'=current_setting('test.identity.doc'),'metadata scoped');
select pg_temp.bi_ok((select count(*)=2 from storage.objects where name like 'business/%'),'owner reads own company docs');
update storage.objects set name='other.pdf' where name like 'business/%';
delete from storage.objects where name like 'business/%';
select pg_temp.bi_ok((select count(*)=2 from storage.objects where name like 'business/%'),'business files immutable');
select pg_temp.bi_actor('b2222222-2222-4222-8222-222222222222','b2222222-bbbb-4222-8222-222222222222');
select pg_temp.bi_ok(not exists(select 1 from storage.objects where name like 'business/%'),'revoked admin cannot read despite broad legacy policy');
select pg_temp.bi_denied($q$insert into storage.objects(bucket_id,name) values('professional-certificates','business/d1111111-1111-4111-8111-111111111111/e3333333-3333-4333-8333-333333333333.pdf')$q$);
select pg_temp.bi_denied($q$select public.jobin_company_document_requests('d1111111-1111-4111-8111-111111111111','credential',null,25)$q$);
reset role;
select pg_temp.bi_ok((select submitted_by_actor='a1111111-1111-4111-8111-111111111111' from public.credential_requests where id=current_setting('test.identity.credential')::uuid),'credential retains submitting human');
-- Simulate an independently authorized reviewer under the existing guard.
insert into private.credential_reviewers(user_id) values('c3333333-3333-4333-8333-333333333333');
select pg_temp.bi_actor('c3333333-3333-4333-8333-333333333333','');
set local role authenticated;
select pg_temp.bi_ok((select count(*)=1 from storage.objects where name like 'business/%'),'credential reviewer reads submitted credential only');
reset role;
delete from private.credential_reviewers where user_id='c3333333-3333-4333-8333-333333333333';
drop policy identity_test_broad_read on storage.objects;
drop policy identity_test_broad_insert on storage.objects;
drop policy identity_test_broad_update on storage.objects;
drop policy identity_test_broad_delete on storage.objects;
