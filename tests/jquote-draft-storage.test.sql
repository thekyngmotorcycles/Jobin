\set ON_ERROR_STOP on
begin;
\ir ../docs/validation/jquote-f01/draft-storage.prototype.sql
insert into auth.users(id,raw_user_meta_data) values
 ('a1111111-1111-4111-8111-111111111111','{"account_type":"personal","display_name":"Draft A"}'),
 ('b2222222-2222-4222-8222-222222222222','{"account_type":"personal","display_name":"Draft B"}'),
 ('c3333333-3333-4333-8333-333333333333','{"account_type":"company","display_name":"Draft Company"}');
create function pg_temp.jq_assert(ok boolean,label text) returns void language plpgsql as $$
begin if not coalesce(ok,false) then raise exception 'JQ-F01: %',label; end if;end $$;
create function pg_temp.jq_expect(statement text,expected text) returns void language plpgsql as $$
begin
 begin execute statement; exception when others then
  if sqlstate=expected then return;else raise;end if;
 end;
 raise exception 'Unexpected success: %',statement;
end $$;
select pg_temp.jq_assert(not has_table_privilege('authenticated','private.jq_test_drafts','SELECT'),'no direct draft read');
select pg_temp.jq_assert(not has_table_privilege('authenticated','private.jq_test_operations','INSERT'),'no direct operation insert');
select pg_temp.jq_assert(not has_function_privilege('anon','private.jq_test_save(uuid,uuid,bigint,jsonb)','EXECUTE'),'anon denied');
select set_config('test.jq.payload','{"recipientId":null,"caseId":null,"currency":"USD","lines":[{"id":1,"description":"Motor","quantity":"","price":"","unit":"unidad","showPrice":false}],"discount":"0","tax":"0","warranty":"","conditions":"","validity":"","warrantyPending":false,"conditionsPending":false}',true);
set local role authenticated;
select set_config('request.jwt.claim.sub','a1111111-1111-4111-8111-111111111111',true);
select set_config('test.jq.first',private.jq_test_save('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',null,null,current_setting('test.jq.payload')::jsonb)::text,true);
select set_config('test.jq.id',(current_setting('test.jq.first')::jsonb)->>'id',true);
select pg_temp.jq_assert(private.jq_test_read(current_setting('test.jq.id')::uuid)=current_setting('test.jq.first')::jsonb,'owner can recover saved draft');
select pg_temp.jq_assert(private.jq_test_save('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',null,null,current_setting('test.jq.payload')::jsonb)=current_setting('test.jq.first')::jsonb,'retry does not duplicate');
select pg_temp.jq_expect($q$select private.jq_test_save('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',null,null,jsonb_set(current_setting('test.jq.payload')::jsonb,'{discount}','"1"'))$q$,'22023');
select pg_temp.jq_expect($q$select private.jq_test_save(gen_random_uuid(),null,null,current_setting('test.jq.payload')::jsonb||'{"owner":"fake"}')$q$,'22023');
select pg_temp.jq_expect($q$select private.jq_test_save(gen_random_uuid(),null,null,jsonb_set(current_setting('test.jq.payload')::jsonb,'{lines,0,showPrice}','"true"'))$q$,'22023');
select pg_temp.jq_assert((private.jq_test_save('dddddddd-dddd-4ddd-8ddd-dddddddddddd',current_setting('test.jq.id')::uuid,1,jsonb_set(current_setting('test.jq.payload')::jsonb,'{lines,0,price}','"350"'))->>'revision')='2','update advances revision');
select pg_temp.jq_expect($q$select private.jq_test_save(gen_random_uuid(),current_setting('test.jq.id')::uuid,1,current_setting('test.jq.payload')::jsonb)$q$,'40001');
select pg_temp.jq_assert((private.jq_test_read(current_setting('test.jq.id')::uuid)->'draft'->'lines'->0->>'price')='350','conflict preserves latest value');
select pg_temp.jq_assert(private.jq_test_save('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',null,null,current_setting('test.jq.payload')::jsonb)=current_setting('test.jq.first')::jsonb,'retry returns original snapshot after later edit');
select set_config('request.jwt.claim.sub','b2222222-2222-4222-8222-222222222222',true);
select pg_temp.jq_assert(private.jq_test_read(current_setting('test.jq.id')::uuid) is null,'other account cannot read');
select pg_temp.jq_expect($q$select private.jq_test_save(gen_random_uuid(),current_setting('test.jq.id')::uuid,2,current_setting('test.jq.payload')::jsonb)$q$,'42501');
select pg_temp.jq_assert(private.jq_test_save('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',null,null,current_setting('test.jq.payload')::jsonb)->>'id'<>current_setting('test.jq.id'),'same operation ID isolated by account');
select set_config('request.jwt.claim.sub','c3333333-3333-4333-8333-333333333333',true);
select pg_temp.jq_assert(private.jq_test_read(current_setting('test.jq.id')::uuid) is null,'company account cannot read personal draft');
select set_config('request.jwt.claim.sub','',true);
select pg_temp.jq_expect($q$select private.jq_test_read(current_setting('test.jq.id')::uuid)$q$,'42501');
reset role;
update public.profiles set deactivated_at=now() where id='a1111111-1111-4111-8111-111111111111';
set local role authenticated;
select set_config('request.jwt.claim.sub','a1111111-1111-4111-8111-111111111111',true);
select pg_temp.jq_expect($q$select private.jq_test_read(current_setting('test.jq.id')::uuid)$q$,'42501');
select pg_temp.jq_expect($q$select private.jq_test_save('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',null,null,current_setting('test.jq.payload')::jsonb)$q$,'42501');
reset role;
select pg_temp.jq_assert((select count(*)=2 from private.jq_test_drafts),'exactly two accounts created one draft each');
rollback;
