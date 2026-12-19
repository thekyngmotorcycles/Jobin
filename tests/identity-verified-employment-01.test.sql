-- Same disposable transaction as identity-business-01. Before employer-link
-- scenario, which later revokes A's session and changes membership revisions.
select pg_temp.bi_ok(not has_function_privilege('anon','public.jobin_company_approve_employment(uuid,uuid)','EXECUTE'),'guest cannot approve verified employment');
insert into auth.sessions values('f4444444-aaaa-4444-8444-444444444444','f4444444-4444-4444-8444-444444444444',null);
-- Grant only inside the fixture: real verification and accreditation require JAdmin.
insert into private.credential_reviewers(user_id) values('a1111111-1111-4111-8111-111111111111');
insert into public.credential_requests(id,owner_id,profession_code,request_kind,organization_kind,storage_path)
 values('e1111111-1111-4111-8111-111111111111','d1111111-1111-4111-8111-111111111111','electricista','organization','company','fixture/company.pdf');
select pg_temp.bi_actor('a1111111-1111-4111-8111-111111111111','a1111111-aaaa-4111-8111-111111111111');
set local role authenticated;
select pg_temp.bi_denied($q$select public.jobin_decide_credential('e1111111-1111-4111-8111-111111111111',true,'Conflict of interest')$q$);
reset role;
select pg_temp.bi_ok(not exists(select 1 from public.organization_scopes where organization_id='d1111111-1111-4111-8111-111111111111'),'conflicted review rolls back scope');
insert into private.credential_reviewers(user_id) values('c3333333-3333-4333-8333-333333333333');
select pg_temp.bi_actor('c3333333-3333-4333-8333-333333333333','');
set local role authenticated;
select public.jobin_decide_credential('e1111111-1111-4111-8111-111111111111',true,'Independent credential review');
select pg_temp.bi_actor('f4444444-4444-4444-8444-444444444444','f4444444-aaaa-4444-8444-444444444444');
select public.jobin_set_profession('electricista','graduado');
select set_config('test.identity.verified',public.jobin_claim_employment('d1111111-1111-4111-8111-111111111111','Technician',current_date)::text,true);
select pg_temp.bi_denied($q$select public.jobin_company_approve_employment('d1111111-1111-4111-8111-111111111111',current_setting('test.identity.verified')::uuid)$q$);
select pg_temp.bi_actor('a1111111-1111-4111-8111-111111111111','a1111111-aaaa-4111-8111-111111111111');
select pg_temp.bi_ok(public.jobin_company_verified_employment('d1111111-1111-4111-8111-111111111111',null,25)->'items'->0->>'id'=current_setting('test.identity.verified'),'owner reads scoped pending employment');
select pg_temp.bi_ok(public.jobin_company_verified_employment('d2222222-2222-4222-8222-222222222222',null,25)->'items'='[]'::jsonb,'other owned company isolated');
select pg_temp.bi_denied($q$select public.jobin_company_approve_employment('d1111111-1111-4111-8111-111111111111',current_setting('test.identity.verified')::uuid)$q$);
reset role;
-- Verified-company fixture uses the existing verification rows; no self-approval.
insert into public.company_verification_requests(id,company_id,submitted_by,industry,municipality,state,status)
 values('e2222222-2222-4222-8222-222222222222','d1111111-1111-4111-8111-111111111111','a1111111-1111-4111-8111-111111111111','Electrical','Miami','FL','approved');
insert into public.company_verifications(company_id,request_id,verified_by,valid_until)
 values('d1111111-1111-4111-8111-111111111111','e2222222-2222-4222-8222-222222222222','c3333333-3333-4333-8333-333333333333',now()+interval '1 year');
set local role authenticated;
select pg_temp.bi_denied($q$select public.jobin_company_approve_employment('d2222222-2222-4222-8222-222222222222',current_setting('test.identity.verified')::uuid)$q$);
select public.jobin_company_approve_employment('d1111111-1111-4111-8111-111111111111',current_setting('test.identity.verified')::uuid);
select public.jobin_company_set_representative('d1111111-1111-4111-8111-111111111111',current_setting('test.identity.verified')::uuid,true);
select pg_temp.bi_ok((public.jobin_company_verified_employment('d1111111-1111-4111-8111-111111111111',null,25)->'items'->0->>'can_represent')::boolean,'approved employee can represent scoped company');
reset role;
select pg_temp.bi_ok(exists(select 1 from public.profession_seals where worker_id='f4444444-4444-4444-8444-444444444444' and origin='empresa' and revoked_at is null and organization_id='d1111111-1111-4111-8111-111111111111'),'existing seal trigger preserves employer provenance');
select pg_temp.bi_ok(exists(select 1 from public.employment_events where record_id=current_setting('test.identity.verified')::uuid and actor_id='a1111111-1111-4111-8111-111111111111'),'existing immutable audit retains human actor');
\ir identity-company-work-media-01.test.sql
select pg_temp.bi_actor('b2222222-2222-4222-8222-222222222222','b2222222-bbbb-4222-8222-222222222222');
set local role authenticated;
select pg_temp.bi_denied($q$select public.jobin_company_end_employment('d1111111-1111-4111-8111-111111111111',current_setting('test.identity.verified')::uuid,current_date)$q$);
select pg_temp.bi_ok(not exists(select 1 from public.employment_events where record_id=current_setting('test.identity.verified')::uuid),'unrelated viewer cannot read company audit actors');
select pg_temp.bi_actor('a1111111-1111-4111-8111-111111111111','a1111111-aaaa-4111-8111-111111111111');
select public.jobin_company_end_employment('d1111111-1111-4111-8111-111111111111',current_setting('test.identity.verified')::uuid,current_date);
reset role;
select pg_temp.bi_ok(not exists(select 1 from public.profession_seals where worker_id='f4444444-4444-4444-8444-444444444444' and origin='empresa' and revoked_at is null),'ending employment revokes company seal');
select pg_temp.bi_ok((select not can_represent from public.organization_representatives where employment_id=current_setting('test.identity.verified')::uuid),'ending employment revokes representation');

select pg_temp.bi_ok(not private.jobin_company_media_current(current_setting('test.identity.company_flash')::uuid),'revoked employment no longer allows media transition');
select pg_temp.bi_denied($q$update public.work_media set status='moderating' where id=current_setting('test.identity.company_flash')::uuid$q$);
select pg_temp.bi_ok((select business_author_id='d1111111-1111-4111-8111-111111111111' from public.work_media where id=current_setting('test.identity.company_live')::uuid),'historic attribution retained after end');
update private.media_safety_config set moderation_ready=false,video_ready=false,live_lease_supported=false,coverage='{}',heartbeat_at=null where id;
delete from private.jobin_workspace_pilot where actor_id='f4444444-4444-4444-8444-444444444444';

-- Leave membership revisions and fixture session unchanged for next scenario.
delete from auth.sessions where id='f4444444-aaaa-4444-8444-444444444444';
