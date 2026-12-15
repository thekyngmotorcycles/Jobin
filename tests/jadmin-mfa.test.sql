-- Disposable CI only. Minimal hosted Auth and identity contracts missing from migrations.
begin;
alter table auth.users add column deleted_at timestamptz,add column banned_until timestamptz;
create table auth.sessions(id uuid primary key,user_id uuid,aal text,factor_id uuid,not_after timestamptz);
create table auth.mfa_factors(id uuid primary key,user_id uuid,factor_type text,status text);
create table public.identity_verification_requests(user_id uuid);
create table public.identity_review_admins(user_id uuid);
create function public.is_identity_reviewer() returns boolean language sql stable security definer as $$
 select exists(select from public.identity_review_admins where user_id=auth.uid())
$$;
create function public.identity_review_queue() returns table(
 id uuid,user_id uuid,country_code text,document_type text,legal_name text,front_path text,
 back_path text,status text,submitted_at timestamptz,reviewed_at timestamptz,reviewer_notes text)
 language sql as $$ select gen_random_uuid(),user_id,'AR','ID','Example','path',null,'pending',now(),null::timestamptz,null
 from public.identity_verification_requests $$;
create function public.identity_review_history() returns table(
 request_id uuid,reviewer_id uuid,decision text,notes text,decided_at timestamptz)
 language sql as $$ select gen_random_uuid(),auth.uid(),'approved',null,now() $$;
create function public.identity_review_decide(uuid,boolean,text) returns boolean language sql as $$ select $2 $$;
alter table public.identity_verification_requests enable row level security;
grant select on public.identity_verification_requests to authenticated;
create policy existing_identity on public.identity_verification_requests for select to authenticated
 using(user_id=auth.uid() or public.is_identity_reviewer());
create policy existing_identity_docs on storage.objects for select to authenticated
 using(bucket_id='identity-documents' and (split_part(name,'/',1)=auth.uid()::text or public.is_identity_reviewer()));
\ir ../supabase/security-review/jadmin-mfa.sql

create function pg_temp.check_mfa(v boolean,label text) returns void language plpgsql as $$
begin if v is not true then raise exception 'JAdmin MFA: %',label; end if; end $$;
create function pg_temp.expect_denial(stmt text, reason text) returns void language plpgsql as $$
begin
 begin execute stmt;
 exception when others then if position(reason in sqlerrm)>0 then return; end if; raise; end;
 raise exception 'Expected denial: %',stmt;
end $$;
create function pg_temp.claims_for_test(aal text,age_seconds int) returns void language sql as $$
 select set_config('request.jwt.claims',jsonb_build_object(
   'sub',auth.uid(),'session_id','31000000-0000-4000-8000-000000000003','aal',aal,
   'exp',extract(epoch from now())+3600,'amr',jsonb_build_array(jsonb_build_object(
     'method','totp','timestamp',extract(epoch from now())-age_seconds)))::text,true);
$$;

insert into auth.users(id,raw_user_meta_data) values
 ('31000000-0000-4000-8000-000000000001','{"display_name":"Reviewer","account_type":"personal"}'),
 ('31000000-0000-4000-8000-000000000002','{"display_name":"Normal","account_type":"personal"}');
insert into auth.sessions values ('31000000-0000-4000-8000-000000000003','31000000-0000-4000-8000-000000000001',
 'aal2','31000000-0000-4000-8000-000000000004',null);
insert into auth.mfa_factors values ('31000000-0000-4000-8000-000000000004','31000000-0000-4000-8000-000000000001','totp','verified');
insert into private.credential_reviewers(user_id) values('31000000-0000-4000-8000-000000000001');
insert into private.moderators(user_id) values('31000000-0000-4000-8000-000000000001');
insert into public.identity_review_admins values('31000000-0000-4000-8000-000000000001');
insert into public.identity_verification_requests values('31000000-0000-4000-8000-000000000002');
insert into storage.buckets(id,name) values('identity-documents','identity-documents');
insert into storage.objects(bucket_id,name) values
 ('identity-documents','31000000-0000-4000-8000-000000000002/front'),
 ('professional-certificates','31000000-0000-4000-8000-000000000002/cert'),
 ('employer-report-evidence','31000000-0000-4000-8000-000000000002/evidence');
insert into public.credential_requests(owner_id,profession_code,request_kind,storage_path)
 values ('31000000-0000-4000-8000-000000000002','electricista','person','test/cert');
select pg_temp.check_mfa(not has_function_privilege('authenticated','private.identity_review_decide(uuid,boolean,text)','EXECUTE'),'no original RPC access');
select pg_temp.check_mfa(not has_function_privilege('anon','public.jobin_jadmin_access()','EXECUTE'),'no anonymous discovery');

set local role authenticated;
select set_config('request.jwt.claim.sub','31000000-0000-4000-8000-000000000002',true);
select pg_temp.claims_for_test('aal1',0);
select pg_temp.check_mfa(not (public.jobin_jadmin_access()->>'identity')::boolean,'normal account');
select pg_temp.check_mfa((select count(*)=1 from public.credential_requests),'own credential remains visible');
select pg_temp.check_mfa((select count(*)=1 from public.identity_verification_requests),'own identity remains visible');
select pg_temp.check_mfa((select count(*)=3 from storage.objects),'own documents remain visible');
select pg_temp.check_mfa(public.jobin_professional_workspace()->'card'->>'id'=auth.uid()::text,'ordinary profile');
select pg_temp.claims_for_test('aal2',0);
select pg_temp.check_mfa(private.jadmin_seconds()=0,'foreign session even with aal2');

select set_config('request.jwt.claim.sub','31000000-0000-4000-8000-000000000001',true);
select pg_temp.claims_for_test('aal1',0);
select pg_temp.check_mfa((public.jobin_jadmin_access()->>'identity')::boolean and private.jadmin_seconds()=0,'discovery only');
select pg_temp.check_mfa(not exists(select from public.identity_verification_requests),'private identity');
select pg_temp.check_mfa(not exists(select from public.credential_requests),'private credentials');
select pg_temp.check_mfa(not exists(select from storage.objects),'private files');
select pg_temp.expect_denial('select public.identity_review_queue()','verificación administrativa');
select pg_temp.expect_denial('select public.identity_review_history()','verificación administrativa');
select pg_temp.expect_denial('select public.identity_review_decide(gen_random_uuid(),true)','verificación administrativa');
select pg_temp.expect_denial('select public.jobin_credential_queue()','Credential reviewers only');
select pg_temp.expect_denial('select public.jobin_decide_credential(gen_random_uuid(),true,''valid'')','Credential reviewers only');
select pg_temp.expect_denial('select public.jobin_safety_review_queue()','Moderators only');
select pg_temp.expect_denial('select public.jobin_review_safety_appeal(gen_random_uuid(),true,''approved case'')','Moderators only');
select pg_temp.expect_denial('select public.jobin_moderation_review_artifact(gen_random_uuid())','Moderators only');

select pg_temp.claims_for_test('aal2',1801);
select pg_temp.check_mfa(private.jadmin_seconds()=0,'expired TOTP even after JWT refresh');
select pg_temp.expect_denial('select public.identity_review_history()','verificación administrativa');
select pg_temp.claims_for_test('aal2',60);
select pg_temp.check_mfa(private.jadmin_seconds() between 1 and 1740,'live authorization');
select pg_temp.check_mfa((select count(*)=3 from storage.objects),'authorized documents');
select pg_temp.check_mfa((select count(*)=1 from public.identity_review_queue()),'identity queue');
select pg_temp.check_mfa(public.identity_review_decide(gen_random_uuid(),true),'identity decision');
select pg_temp.check_mfa(jsonb_array_length(public.jobin_credential_queue())=1,'credentials');
select pg_temp.check_mfa(public.jobin_safety_review_queue() ? 'appeals','safety');

reset role;
delete from private.credential_reviewers where user_id=auth.uid();
set local role authenticated;
select pg_temp.expect_denial('select public.jobin_credential_queue()','Credential reviewers only');
select pg_temp.check_mfa(private.active_safety_moderator(),'independent moderation');
reset role;
update auth.mfa_factors set status='unverified';
set local role authenticated;
select pg_temp.expect_denial('select public.jobin_safety_review_queue()','Moderators only');
reset role;
update auth.mfa_factors set status='verified';
update auth.sessions set not_after=now()-interval '1 minute';
select pg_temp.check_mfa(private.jadmin_seconds()=0,'expired session');
delete from auth.sessions;
select pg_temp.check_mfa(private.jadmin_seconds()=0,'revoked session');
rollback;
