\set ON_ERROR_STOP on
begin;
-- CI auth fixtures only. No changes to the application's auth bootstrap.
create table auth.sessions(id uuid primary key,user_id uuid not null references auth.users(id),not_after timestamptz);
create function auth.jwt() returns jsonb language sql stable as $jwt$
 select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb;
$jwt$;
\ir ../supabase/security-review/jquote-drafts.sql
insert into auth.users(id,raw_user_meta_data) values
 ('a1111111-1111-4111-8111-111111111111','{"account_type":"personal","display_name":"Draft A"}'),
 ('b2222222-2222-4222-8222-222222222222','{"account_type":"personal","display_name":"Draft B"}'),
 ('c3333333-3333-4333-8333-333333333333','{"account_type":"company","display_name":"Draft Company"}');
insert into auth.sessions(id,user_id,not_after) values
 ('a1111111-aaaa-4111-8111-111111111111','a1111111-1111-4111-8111-111111111111',null),
 ('b2222222-bbbb-4222-8222-222222222222','b2222222-2222-4222-8222-222222222222',null),
 ('c3333333-cccc-4333-8333-333333333333','c3333333-3333-4333-8333-333333333333',null);
create function pg_temp.jq_assert(ok boolean,label text) returns void language plpgsql as $$
begin if not coalesce(ok,false) then raise exception 'JQ-F01: %',label; end if;end $$;
create function pg_temp.jq_expect(statement text,expected text) returns void language plpgsql as $$
begin
 begin execute statement; exception when others then
  if sqlstate=expected then return;else raise;end if;
 end;
 raise exception 'Unexpected success: %',statement;
end $$;
select pg_temp.jq_assert(not has_table_privilege('authenticated','private.jobin_quote_drafts','SELECT'),'no direct draft read');
select pg_temp.jq_assert(not has_table_privilege('authenticated','private.jobin_quote_draft_operations','INSERT'),'no direct operation insert');
select pg_temp.jq_assert(not has_function_privilege('anon','public.jobin_quote_draft_save(uuid,uuid,bigint,jsonb)','EXECUTE'),'anon denied');
select pg_temp.jq_assert(not has_function_privilege('anon','private.jobin_quote_draft_save(uuid,uuid,bigint,jsonb)','EXECUTE'),'anon private implementation denied');
select pg_temp.jq_assert(not has_function_privilege('anon','public.jobin_quote_draft_list(uuid,integer)','EXECUTE'),'anon list denied');
select pg_temp.jq_assert(not exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'jobin_quote_draft_%' and p.prosecdef),'public wrappers never definer');
select set_config('test.jq.payload','{"recipientId":null,"caseId":null,"currency":"USD","lines":[{"id":1,"description":"Motor","quantity":"","price":"","unit":"unidad","showPrice":false}],"discount":"0","tax":"0","warranty":"","conditions":"","validity":"","warrantyPending":false,"conditionsPending":false}',true);
set local role authenticated;
select set_config('request.jwt.claim.sub','a1111111-1111-4111-8111-111111111111',true);
select set_config('request.jwt.claims','{"session_id":"a1111111-aaaa-4111-8111-111111111111"}',true);
select set_config('test.jq.first',public.jobin_quote_draft_save('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',null,null,current_setting('test.jq.payload')::jsonb)::text,true);
select set_config('test.jq.id',(current_setting('test.jq.first')::jsonb)->>'id',true);
select pg_temp.jq_assert(public.jobin_quote_draft_read(current_setting('test.jq.id')::uuid)=current_setting('test.jq.first')::jsonb,'owner can recover saved draft');
select pg_temp.jq_assert(public.jobin_quote_draft_save('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',null,null,current_setting('test.jq.payload')::jsonb)=current_setting('test.jq.first')::jsonb,'retry does not duplicate');
select pg_temp.jq_expect($q$select public.jobin_quote_draft_save('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',null,null,jsonb_set(current_setting('test.jq.payload')::jsonb,'{discount}','"1"'))$q$,'22023');
select pg_temp.jq_expect($q$select public.jobin_quote_draft_save(gen_random_uuid(),null,null,current_setting('test.jq.payload')::jsonb||'{"owner":"fake"}')$q$,'22023');
select pg_temp.jq_expect($q$select public.jobin_quote_draft_save(gen_random_uuid(),null,null,jsonb_set(current_setting('test.jq.payload')::jsonb,'{lines,0,showPrice}','"true"'))$q$,'22023');
select pg_temp.jq_assert((public.jobin_quote_draft_save('dddddddd-dddd-4ddd-8ddd-dddddddddddd',current_setting('test.jq.id')::uuid,1,jsonb_set(current_setting('test.jq.payload')::jsonb,'{lines,0,price}','"350"'))->>'revision')='2','update advances revision');
select pg_temp.jq_expect($q$select public.jobin_quote_draft_save(gen_random_uuid(),current_setting('test.jq.id')::uuid,1,current_setting('test.jq.payload')::jsonb)$q$,'40001');
select pg_temp.jq_assert((public.jobin_quote_draft_read(current_setting('test.jq.id')::uuid)->'draft'->'lines'->0->>'price')='350','conflict preserves latest value');
select pg_temp.jq_assert(public.jobin_quote_draft_save('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',null,null,current_setting('test.jq.payload')::jsonb)=current_setting('test.jq.first')::jsonb,'retry returns original snapshot after later edit');
select set_config('request.jwt.claim.sub','b2222222-2222-4222-8222-222222222222',true);
select set_config('request.jwt.claims','{"session_id":"b2222222-bbbb-4222-8222-222222222222"}',true);
select pg_temp.jq_assert(public.jobin_quote_draft_read(current_setting('test.jq.id')::uuid) is null,'other account cannot read');
select pg_temp.jq_expect($q$select public.jobin_quote_draft_save(gen_random_uuid(),current_setting('test.jq.id')::uuid,2,current_setting('test.jq.payload')::jsonb)$q$,'42501');
select pg_temp.jq_assert(public.jobin_quote_draft_save('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',null,null,current_setting('test.jq.payload')::jsonb)->>'id'<>current_setting('test.jq.id'),'same operation ID isolated by account');
select set_config('request.jwt.claim.sub','c3333333-3333-4333-8333-333333333333',true);
select set_config('request.jwt.claims','{"session_id":"c3333333-cccc-4333-8333-333333333333"}',true);
select pg_temp.jq_assert(public.jobin_quote_draft_read(current_setting('test.jq.id')::uuid) is null,'company account cannot read personal draft');
select set_config('request.jwt.claim.sub','',true);
select pg_temp.jq_expect($q$select public.jobin_quote_draft_read(current_setting('test.jq.id')::uuid)$q$,'42501');
reset role;
update public.profiles set deactivated_at=now() where id='a1111111-1111-4111-8111-111111111111';
set local role authenticated;
select set_config('request.jwt.claim.sub','a1111111-1111-4111-8111-111111111111',true);
select set_config('request.jwt.claims','{"session_id":"a1111111-aaaa-4111-8111-111111111111"}',true);
select pg_temp.jq_expect($q$select public.jobin_quote_draft_read(current_setting('test.jq.id')::uuid)$q$,'42501');
select pg_temp.jq_expect($q$select public.jobin_quote_draft_save('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',null,null,current_setting('test.jq.payload')::jsonb)$q$,'42501');
reset role;

select pg_temp.jq_assert((select count(*)=2 from private.jobin_quote_drafts),'exactly two accounts created one draft each');
-- Verify revocation and expiry independently of account deactivation.
update public.profiles set deactivated_at=null where id='a1111111-1111-4111-8111-111111111111';
set local role authenticated;
select pg_temp.jq_assert(jsonb_array_length(public.jobin_quote_draft_list(null,20))=1,'owner list contains only own draft');
select pg_temp.jq_assert(not (public.jobin_quote_draft_list(null,20)->0 ? 'draft'),'list omits private payload');
select pg_temp.jq_assert(public.jobin_quote_draft_list(current_setting('test.jq.id')::uuid,1)='[]'::jsonb,'keyset next page');
select pg_temp.jq_expect($q$select public.jobin_quote_draft_list(null,51)$q$,'22023');
select pg_temp.jq_expect($q$select public.jobin_quote_draft_save(gen_random_uuid(),null,null,jsonb_set(current_setting('test.jq.payload')::jsonb,'{recipientId}','"b2222222-2222-4222-8222-222222222222"'))$q$,'22023');
select pg_temp.jq_expect($q$select public.jobin_quote_draft_save(gen_random_uuid(),null,null,jsonb_set(current_setting('test.jq.payload')::jsonb,'{caseId}','"b2222222-2222-4222-8222-222222222222"'))$q$,'22023');
select set_config('request.jwt.claims','{"session_id":"b2222222-bbbb-4222-8222-222222222222"}',true);
select pg_temp.jq_expect($q$select public.jobin_quote_draft_read(current_setting('test.jq.id')::uuid)$q$,'42501');
select set_config('request.jwt.claims','{"session_id":"malformed"}',true);
select pg_temp.jq_expect($q$select public.jobin_quote_draft_list(null,20)$q$,'42501');
select set_config('request.jwt.claims','{"session_id":"a1111111-aaaa-4111-8111-111111111111"}',true);
reset role;
update auth.sessions set not_after=now()-interval '1 second' where id='a1111111-aaaa-4111-8111-111111111111';
set local role authenticated;
select pg_temp.jq_expect($q$select public.jobin_quote_draft_read(current_setting('test.jq.id')::uuid)$q$,'42501');
reset role;
delete from auth.sessions where id='a1111111-aaaa-4111-8111-111111111111';
set local role authenticated;
select pg_temp.jq_expect($q$select public.jobin_quote_draft_read(current_setting('test.jq.id')::uuid)$q$,'42501');
select pg_temp.jq_expect($q$select public.jobin_quote_draft_save(gen_random_uuid(),null,null,current_setting('test.jq.payload')::jsonb)$q$,'42501');
select set_config('request.jwt.claim.sub','c3333333-3333-4333-8333-333333333333',true);
select set_config('request.jwt.claims','{"session_id":"c3333333-cccc-4333-8333-333333333333"}',true);
select pg_temp.jq_assert(public.jobin_quote_draft_save(gen_random_uuid(),null,null,current_setting('test.jq.payload')::jsonb)->>'revision'='1','company owns its own private drafts');
select pg_temp.jq_assert(jsonb_array_length(public.jobin_quote_draft_list(null,20))=1,'company list isolated');
reset role;
set local role authenticated;

-- Deletion cannot expose or recreate historical snapshots; stale revisions do not delete.
select set_config('request.jwt.claim.sub','b2222222-2222-4222-8222-222222222222',true);
select set_config('request.jwt.claims','{"session_id":"b2222222-bbbb-4222-8222-222222222222"}',true);
select pg_temp.jq_assert(not public.jobin_quote_draft_delete(current_setting('test.jq.id')::uuid,2),'unrelated user cannot delete');
select set_config('test.jq.b',(public.jobin_quote_draft_list(null,20)->0->>'id'),true);
select pg_temp.jq_expect($q$select public.jobin_quote_draft_delete(current_setting('test.jq.b')::uuid,2)$q$,'40001');
select pg_temp.jq_assert(public.jobin_quote_draft_delete(current_setting('test.jq.b')::uuid,1),'owner deletes exact revision');
select pg_temp.jq_assert(not public.jobin_quote_draft_delete(current_setting('test.jq.b')::uuid,1),'repeat delete is harmless');
select pg_temp.jq_assert(public.jobin_quote_draft_read(current_setting('test.jq.b')::uuid) is null,'deleted draft inaccessible');
select pg_temp.jq_expect($q$select public.jobin_quote_draft_save('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',null,null,current_setting('test.jq.payload')::jsonb)$q$,'42501');
reset role;
select pg_temp.jq_assert(not exists(select 1 from private.jobin_quote_draft_operations where owner_id='b2222222-2222-4222-8222-222222222222' and (result ? 'draft' or command ? 'draft')),'deleted snapshots erased');
select pg_temp.jq_assert(not has_function_privilege('anon','public.jobin_quote_draft_delete(uuid,bigint)','EXECUTE'),'anon cannot delete');
rollback;
