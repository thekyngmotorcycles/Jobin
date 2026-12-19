-- Disposable canonical identity integration; never run against hosted.
\set ON_ERROR_STOP on
begin;
create table auth.sessions(id uuid primary key,user_id uuid not null references auth.users(id),not_after timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$select current_setting('request.jwt.claims',true)::jsonb$$;
create table if not exists public.jcard_business_details(owner_id uuid primary key references public.profiles(id),business_handle text,name text not null);
alter table public.jcard_business_details enable row level security;
insert into auth.users(id,raw_user_meta_data) values
 ('a1111111-1111-4111-8111-111111111111','{"account_type":"personal","display_name":"Owner"}'),
 ('b2222222-2222-4222-8222-222222222222','{"account_type":"personal","display_name":"Admin"}'),
 ('c3333333-3333-4333-8333-333333333333','{"account_type":"company","display_name":"Legacy"}');
insert into auth.sessions values
 ('a1111111-aaaa-4111-8111-111111111111','a1111111-1111-4111-8111-111111111111',null),
 ('b2222222-bbbb-4222-8222-222222222222','b2222222-2222-4222-8222-222222222222',null);
update public.jcard_profiles set handle='legacy_company' where profile_id='c3333333-3333-4333-8333-333333333333';
\ir ../supabase/security-review/workspace-01.sql
\ir ../supabase/security-review/identity-handles-01.sql
\ir ../supabase/security-review/identity-business-01.sql
-- Hosted table is missing from versioned migrations. Reproduce catalog shape only in CI.
create table public.jobin_employer_links(
 id uuid primary key default gen_random_uuid(),
 worker_id uuid not null references public.profiles(id) on delete cascade,
 company_id uuid not null references public.organizations(profile_id) on delete cascade,
 status text not null default 'pending' check(status in ('pending','approved','rejected','withdrawn','ended')),
 requested_at timestamptz not null default now(),decided_at timestamptz,ended_at timestamptz
);
create unique index jobin_one_approved_employer on public.jobin_employer_links(worker_id) where status='approved';
create unique index jobin_one_pending_employer on public.jobin_employer_links(worker_id) where status='pending';
create unique index jobin_one_active_pair on public.jobin_employer_links(worker_id,company_id) where status in ('pending','approved');
alter table public.jobin_employer_links enable row level security;
-- Deliberately simulate legacy grants as defense-in-depth, not as a hosted finding.
grant all on public.jobin_employer_links to authenticated,anon;
grant update(status) on public.jobin_employer_links to authenticated;
\ir ../supabase/security-review/employer-links-authorization.sql
\ir ../supabase/security-review/identity-employer-links-01.sql
create function pg_temp.bi_ok(ok boolean,label text) returns void language plpgsql as $$begin if not coalesce(ok,false) then raise exception 'Business identity: %',label;end if;end$$;
create function pg_temp.bi_actor(a text,s text) returns void language plpgsql as $$begin perform set_config('request.jwt.claim.sub',a,true);perform set_config('request.jwt.claims',jsonb_build_object('session_id',s)::text,true);end$$;
create function pg_temp.bi_denied(stmt text) returns void language plpgsql as $$begin begin execute stmt;exception when insufficient_privilege then return;end;raise exception 'Expected denial';end$$;
create function pg_temp.bi_collision(stmt text) returns void language plpgsql as $$begin begin execute stmt;exception when unique_violation then return;end;raise exception 'Expected collision';end$$;
create function pg_temp.bi_fk(stmt text) returns void language plpgsql as $$begin begin execute stmt;exception when foreign_key_violation then return;end;raise exception 'Expected FK denial';end$$;
select pg_temp.bi_ok((select count(*)=3 from public.profiles where id=login_user_id and identity_kind='account'),'preserve all legacy IDs and logins');
select pg_temp.bi_ok((select count(*)=1 from public.companies),'preserve legacy company');
select pg_temp.bi_fk($q$insert into public.profiles(id,account_type,display_name) values('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','personal','Invalid account')$q$);
select pg_temp.bi_fk($q$insert into private.jobin_workspaces(id,created_by,name,kind) values('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee','a1111111-1111-4111-8111-111111111111','Orphan','business')$q$);
select pg_temp.bi_actor('a1111111-1111-4111-8111-111111111111','a1111111-aaaa-4111-8111-111111111111');
select pg_temp.bi_denied($q$select private.jobin_create_business_draft('d1111111-1111-4111-8111-111111111111','Company A','company_a')$q$);
insert into private.jobin_workspace_pilot(actor_id) values('a1111111-1111-4111-8111-111111111111'),('b2222222-2222-4222-8222-222222222222');
select pg_temp.bi_ok(private.jobin_create_business_draft('d1111111-1111-4111-8111-111111111111','Company A','company_a')='d1111111-1111-4111-8111-111111111111','create independent business');
select private.jobin_create_business_draft('d2222222-2222-4222-8222-222222222222','Company B','company_b');
select private.jobin_create_business_draft('d1111111-1111-4111-8111-111111111111','Company A','company_a');
select pg_temp.bi_collision($q$select private.jobin_create_business_draft('d3333333-3333-4333-8333-333333333333','Duplicate','legacy_company')$q$);
select pg_temp.bi_ok((select count(*)=3 from auth.users),'no synthetic auth account');
select pg_temp.bi_ok((select count(*)=2 from public.profiles p join public.companies c on c.profile_id=p.id join public.organizations o on o.profile_id=p.id join private.jobin_workspaces w on w.business_profile_id=p.id where p.identity_kind='business' and p.login_user_id is null),'same ID through canonical company and operational scope');
select pg_temp.bi_ok((select count(*)=2 from private.jobin_workspace_members where member_id='a1111111-1111-4111-8111-111111111111' and role='owner'),'one actor owns two independent companies');
select pg_temp.bi_ok(not exists(select 1 from public.profiles where id='d3333333-3333-4333-8333-333333333333'),'failed reservation rolls back profile');
select pg_temp.bi_denied($q$select private.jobin_workspace_require('d1111111-1111-4111-8111-111111111111','members.manage')$q$);
select pg_temp.bi_ok(not has_function_privilege('authenticated','private.jobin_create_business_draft(uuid,text,text)','execute'),'no public creation endpoint');
set local role authenticated;
select pg_temp.bi_ok((select count(*)=1 from public.companies),'draft companies hidden');
select pg_temp.bi_ok((select count(*)=1 from public.organizations),'draft organizations hidden');
select pg_temp.bi_ok(jsonb_array_length(public.jobin_workspace_list(null,25)->'items')=0,'draft spaces hidden');
select pg_temp.bi_ok(public.jobin_jcard_data('d1111111-1111-4111-8111-111111111111') is null,'draft card not exposed');
select pg_temp.bi_denied($q$select public.jobin_workspace_member_change('d1111111-1111-4111-8111-111111111111','b2222222-2222-4222-8222-222222222222','invite','admin',null)$q$);
reset role;
select pg_temp.bi_actor('b2222222-2222-4222-8222-222222222222','b2222222-bbbb-4222-8222-222222222222');
select pg_temp.bi_denied($q$select private.jobin_create_business_draft('d1111111-1111-4111-8111-111111111111','Company A','company_a')$q$);
-- Simulate a FUTURE validated activation, privileged fixture only. No activation RPC.
update public.profiles set deactivated_at=null where id in ('d1111111-1111-4111-8111-111111111111','d2222222-2222-4222-8222-222222222222');
select pg_temp.bi_actor('a1111111-1111-4111-8111-111111111111','a1111111-aaaa-4111-8111-111111111111');
set local role authenticated;
select pg_temp.bi_ok(jsonb_array_length(public.jobin_workspace_list(null,25)->'items')=2,'owner sees two active canonical businesses');
select public.jobin_workspace_member_change('d1111111-1111-4111-8111-111111111111','b2222222-2222-4222-8222-222222222222','invite','admin',null);
select pg_temp.bi_actor('b2222222-2222-4222-8222-222222222222','b2222222-bbbb-4222-8222-222222222222');
select public.jobin_workspace_member_change('d1111111-1111-4111-8111-111111111111','b2222222-2222-4222-8222-222222222222','accept',null,1);
reset role;
select pg_temp.bi_ok(private.jobin_workspace_require('d1111111-1111-4111-8111-111111111111','commercial.manage')='b2222222-2222-4222-8222-222222222222','admin acts with real human ID');
select pg_temp.bi_denied($q$select private.jobin_workspace_require('d2222222-2222-4222-8222-222222222222','commercial.manage')$q$);
select pg_temp.bi_denied($q$select private.jobin_workspace_require('d1111111-1111-4111-8111-111111111111','members.manage')$q$);
select pg_temp.bi_actor('a1111111-1111-4111-8111-111111111111','a1111111-aaaa-4111-8111-111111111111');
set local role authenticated;
select public.jobin_workspace_member_change('d1111111-1111-4111-8111-111111111111','b2222222-2222-4222-8222-222222222222','revoke',null,2);
reset role;
select pg_temp.bi_actor('b2222222-2222-4222-8222-222222222222','b2222222-bbbb-4222-8222-222222222222');
select pg_temp.bi_denied($q$select private.jobin_workspace_require('d1111111-1111-4111-8111-111111111111','commercial.manage')$q$);
-- Signup must still create an account backed by auth.users.
insert into auth.users(id,raw_user_meta_data) values('f4444444-4444-4444-8444-444444444444','{"account_type":"personal","display_name":"New human"}');
select pg_temp.bi_ok((select login_user_id=id and identity_kind='account' from public.profiles where id='f4444444-4444-4444-8444-444444444444'),'new human signup unaffected');
\ir ../supabase/security-review/identity-verified-employment-01.sql
\ir ../supabase/security-review/identity-business-documents-01.sql
\ir ../supabase/security-review/identity-company-feed-01.sql
\ir identity-company-feed-01.test.sql
\ir ../supabase/security-review/identity-company-feed-photos-01.sql
\ir identity-company-feed-photos-01.test.sql
\ir ../supabase/security-review/identity-company-jshop-01.sql
\ir identity-company-jshop-01.test.sql
\ir ../supabase/security-review/identity-company-jshop-chat-01.sql
\ir identity-company-jshop-chat-01.test.sql
\ir ../supabase/security-review/identity-business-management-01.sql
\ir identity-business-management-01.test.sql
\ir ../supabase/security-review/identity-company-jcards-01.sql
\ir identity-company-jcards-01.test.sql
\ir ../supabase/security-review/identity-search-panel-01.sql
\ir identity-search-panel-01.test.sql
\ir ../supabase/security-review/identity-legacy-transition-01.sql
\ir identity-legacy-transition-01.test.sql
\ir identity-business-documents-01.test.sql
\ir ../supabase/security-review/work-media-privacy.sql
\ir ../supabase/security-review/identity-company-work-media-01.sql
\ir identity-verified-employment-01.test.sql
\ir ../supabase/security-review/jquote-drafts.sql
\ir ../supabase/security-review/jquote-library.sql
\ir ../supabase/security-review/jquote-service-cases.sql
\ir ../supabase/security-review/jquote-versions.sql
\ir ../supabase/security-review/jquote-rpc-candidate.sql
\ir ../supabase/security-review/jquote-f06-local-capabilities.sql
\ir ../supabase/security-review/jquote-rollout-control.sql
\ir ../supabase/security-review/jquote-fix-01.sql
\ir ../supabase/security-review/identity-company-quote-cases-01.sql
\ir ../supabase/security-review/identity-company-quote-editor-01.sql
\ir identity-company-quote-cases-01.test.sql
-- This terminal scenario deletes the owner's session to prove revocation.
\ir identity-employer-links-01.test.sql
rollback;
