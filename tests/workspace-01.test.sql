-- Independent disposable transaction: no dependency on JQuote rollout.
\set ON_ERROR_STOP on
begin;
create table auth.sessions(id uuid primary key,user_id uuid not null references auth.users(id),not_after timestamptz);
create function auth.jwt() returns jsonb language sql stable as $$select current_setting('request.jwt.claims',true)::jsonb$$;
\ir ../supabase/security-review/workspace-01.sql
insert into auth.users(id,raw_user_meta_data) values
 ('a1111111-1111-4111-8111-111111111111','{"account_type":"personal","display_name":"Owner"}'),
 ('b2222222-2222-4222-8222-222222222222','{"account_type":"personal","display_name":"Member"}'),
 ('c3333333-3333-4333-8333-333333333333','{"account_type":"personal","display_name":"Other"}');
insert into auth.sessions values
 ('a1111111-aaaa-4111-8111-111111111111','a1111111-1111-4111-8111-111111111111',null),
 ('b2222222-bbbb-4222-8222-222222222222','b2222222-2222-4222-8222-222222222222',null),
 ('c3333333-cccc-4333-8333-333333333333','c3333333-3333-4333-8333-333333333333',null);
create function pg_temp.ws_ok(ok boolean,label text) returns void language plpgsql as $$begin if not coalesce(ok,false) then raise exception 'Workspace: %',label;end if;end$$;
create function pg_temp.ws_actor(actor text,sid text) returns void language plpgsql as $$begin perform set_config('request.jwt.claim.sub',actor,true);perform set_config('request.jwt.claims',jsonb_build_object('session_id',sid)::text,true);end$$;
create function pg_temp.ws_denied(stmt text) returns void language plpgsql as $$begin begin execute stmt;exception when insufficient_privilege then return;end;raise exception 'Expected denial';end$$;
select pg_temp.ws_ok(not has_table_privilege('authenticated','private.jobin_workspace_members','select'),'private membership');
select pg_temp.ws_ok(not has_function_privilege('anon','public.jobin_workspace_create(uuid,text,text)','execute'),'guest cannot create');
select pg_temp.ws_ok(not has_function_privilege('authenticated','private.jobin_workspace_require(uuid,text)','execute'),'guard internal only');
set local role authenticated;
select pg_temp.ws_actor('a1111111-1111-4111-8111-111111111111','a1111111-aaaa-4111-8111-111111111111');
select pg_temp.ws_ok(not public.jobin_workspace_available(),'off by default');
reset role;
insert into private.jobin_workspace_pilot select id from public.profiles where id in ('a1111111-1111-4111-8111-111111111111','b2222222-2222-4222-8222-222222222222','c3333333-3333-4333-8333-333333333333');
set local role authenticated;
select pg_temp.ws_denied($q$select public.jobin_workspace_create('d3333333-3333-4333-8333-333333333333','Empresa huérfana','business')$q$);
select pg_temp.ws_ok(public.jobin_workspace_create('d1111111-1111-4111-8111-111111111111','Equipo A','collaboration')->>'role'='owner','personal user can create collaboration space');
select pg_temp.ws_ok(public.jobin_workspace_create('d1111111-1111-4111-8111-111111111111','Equipo A','collaboration')->>'role'='owner','creation retry');
select public.jobin_workspace_create('d2222222-2222-4222-8222-222222222222','Equipo B','collaboration');
select pg_temp.ws_ok(jsonb_array_length(public.jobin_workspace_list(null,25)->'items')=2,'multiple spaces');
select pg_temp.ws_ok(public.jobin_workspace_member_change('d1111111-1111-4111-8111-111111111111','b2222222-2222-4222-8222-222222222222','invite','supervisor',null)->>'state'='invited','explicit invitation');
select pg_temp.ws_actor('b2222222-2222-4222-8222-222222222222','b2222222-bbbb-4222-8222-222222222222');
select pg_temp.ws_ok(public.jobin_workspace_list(null,25)->'items'->0->>'state'='invited','invitation visible to invitee only');
select pg_temp.ws_denied($q$select public.jobin_workspace_member_change('d1111111-1111-4111-8111-111111111111','b2222222-2222-4222-8222-222222222222','change_role','admin',1)$q$);
select pg_temp.ws_ok(public.jobin_workspace_member_change('d1111111-1111-4111-8111-111111111111','b2222222-2222-4222-8222-222222222222','accept',null,1)->>'state'='active','invitee accepts');
reset role;
select pg_temp.ws_ok(private.jobin_workspace_require('d1111111-1111-4111-8111-111111111111','teams.manage')='b2222222-2222-4222-8222-222222222222','supervisor guard');
select pg_temp.ws_denied($q$select private.jobin_workspace_require('d1111111-1111-4111-8111-111111111111','commercial.manage')$q$);
select pg_temp.ws_denied($q$select private.jobin_workspace_require('d2222222-2222-4222-8222-222222222222','teams.manage')$q$);
set local role authenticated;
select pg_temp.ws_actor('c3333333-3333-4333-8333-333333333333','c3333333-cccc-4333-8333-333333333333');
select pg_temp.ws_ok(jsonb_array_length(public.jobin_workspace_list(null,25)->'items')=0,'outsider sees neither space');
select pg_temp.ws_denied($q$select public.jobin_workspace_member_change('d1111111-1111-4111-8111-111111111111','b2222222-2222-4222-8222-222222222222','revoke',null,2)$q$);
select pg_temp.ws_actor('a1111111-1111-4111-8111-111111111111','a1111111-aaaa-4111-8111-111111111111');
select pg_temp.ws_ok(public.jobin_workspace_member_change('d1111111-1111-4111-8111-111111111111','b2222222-2222-4222-8222-222222222222','revoke',null,2)->>'state'='revoked','owner revokes');
select pg_temp.ws_actor('b2222222-2222-4222-8222-222222222222','b2222222-bbbb-4222-8222-222222222222');
select pg_temp.ws_ok(jsonb_array_length(public.jobin_workspace_list(null,25)->'items')=0,'revoked membership disappears');
reset role;
select pg_temp.ws_denied($q$select private.jobin_workspace_require('d1111111-1111-4111-8111-111111111111','teams.manage')$q$);
select pg_temp.ws_ok((select account_type='personal' from public.profiles where id='a1111111-1111-4111-8111-111111111111'),'original identity preserved');
rollback;
