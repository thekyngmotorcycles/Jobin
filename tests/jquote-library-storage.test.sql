\set ON_ERROR_STOP on
begin;
create table auth.sessions(id uuid primary key,user_id uuid not null references auth.users(id),not_after timestamptz);
create function auth.jwt() returns jsonb language sql stable as $jwt$
 select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb;
$jwt$;
\ir ../supabase/security-review/jquote-drafts.sql
\ir ../supabase/security-review/jquote-library.sql
insert into auth.users(id,raw_user_meta_data) values
 ('a1111111-1111-4111-8111-111111111111','{"account_type":"personal","display_name":"Library A"}'),
 ('b2222222-2222-4222-8222-222222222222','{"account_type":"company","display_name":"Library B"}');
insert into auth.sessions values
 ('a1111111-aaaa-4111-8111-111111111111','a1111111-1111-4111-8111-111111111111',null),
 ('b2222222-bbbb-4222-8222-222222222222','b2222222-2222-4222-8222-222222222222',null);
create function pg_temp.lib_assert(ok boolean,label text) returns void language plpgsql as $fn$
begin if not coalesce(ok,false) then raise exception 'JQ-F02: %',label;end if;end $fn$;
create function pg_temp.lib_expect(statement text,expected text) returns void language plpgsql as $fn$
begin
 begin execute statement;exception when others then if sqlstate=expected then return;else raise;end if;end;
 raise exception 'Unexpected success: %',statement;
end $fn$;
select pg_temp.lib_assert(not has_table_privilege('authenticated','private.jobin_quote_library_items','SELECT'),'no raw table access');
select pg_temp.lib_assert(not has_function_privilege('anon','public.jobin_quote_library_save(text,text,bigint,uuid,jsonb)','EXECUTE'),'anon cannot save');
select pg_temp.lib_assert(not has_function_privilege('anon','private.jobin_quote_library_read(text,text)','EXECUTE'),'anon cannot read private');
select set_config('test.lib.module','{"id":1,"name":"Equipment","fields":["price","internal"],"archived":false,"entries":[{"id":2,"name":"Motor","values":{"price":"350","internal":"PRIVATE"},"mode":"fixed","currency":"USD","visibility":"private","humanReview":true,"showQuotePrice":false,"showPublicPrice":false}]}',true);
select set_config('test.lib.template','{"id":"custom-1","name":"Template","items":[{"label":"Motor","unit":"unidad","showPrice":false}],"warranty":true,"conditions":false}',true);
set local role authenticated;
select set_config('request.jwt.claim.sub','a1111111-1111-4111-8111-111111111111',true);
select set_config('request.jwt.claims','{"session_id":"a1111111-aaaa-4111-8111-111111111111"}',true);
select pg_temp.lib_assert(public.jobin_quote_library_read('settings','settings') is null,'new library absent');
select pg_temp.lib_assert(public.jobin_quote_library_save('settings','settings',0,gen_random_uuid(),'{"enabled":true,"rules":"private"}')->>'revision'='1','settings saved');
select set_config('test.lib.first',public.jobin_quote_library_save('module','1',0,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',current_setting('test.lib.module')::jsonb)::text,true);
select pg_temp.lib_assert(public.jobin_quote_library_save('module','1',0,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',current_setting('test.lib.module')::jsonb)=current_setting('test.lib.first')::jsonb,'latest retry identical');
select pg_temp.lib_expect($q$select public.jobin_quote_library_save('module','1',0,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',jsonb_set(current_setting('test.lib.module')::jsonb,'{name}','"Other"'))$q$,'22023');
select pg_temp.lib_assert(public.jobin_quote_library_save('template','custom-1',0,gen_random_uuid(),current_setting('test.lib.template')::jsonb)->>'revision'='1','template saved');
select pg_temp.lib_assert(public.jobin_quote_library_read('module','1')->'value'->'entries'->0->'values'->>'internal'='PRIVATE','own detail preserves private values');
select pg_temp.lib_assert(public.jobin_quote_library_list('module',null,1)->0->>'entryCount'='1','summary count');
select pg_temp.lib_assert(not (public.jobin_quote_library_list('module',null,1)->0 ? 'entries'),'summary omits entries');
select pg_temp.lib_assert(public.jobin_quote_library_list('module','1',1)='[]'::jsonb,'cursor');
select pg_temp.lib_assert(not(public.jobin_quote_library_list('template',null,1)->0 ? 'items'),'template summary omits items');
select pg_temp.lib_expect($q$select public.jobin_quote_library_save('module','1',0,gen_random_uuid(),current_setting('test.lib.module')::jsonb)$q$,'40001');
select pg_temp.lib_expect($q$select public.jobin_quote_library_save('module','2',0,gen_random_uuid(),current_setting('test.lib.module')::jsonb)$q$,'22023');
select pg_temp.lib_expect($q$select public.jobin_quote_library_save('template','custom-1',1,gen_random_uuid(),current_setting('test.lib.template')::jsonb||'{"owner":"fake"}')$q$,'22023');
select pg_temp.lib_expect($q$select public.jobin_quote_library_save('module','1',1,gen_random_uuid(),jsonb_set(current_setting('test.lib.module')::jsonb,'{entries,0,showPublicPrice}','"true"'))$q$,'22023');
select pg_temp.lib_assert(public.jobin_quote_library_save('module','1',1,gen_random_uuid(),jsonb_set(current_setting('test.lib.module')::jsonb,'{archived}','true'))->>'revision'='2','archive preserves item');
select pg_temp.lib_expect($q$select public.jobin_quote_library_save('module','1',0,'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',current_setting('test.lib.module')::jsonb)$q$,'40001');
select pg_temp.lib_assert(public.jobin_quote_library_save('settings','settings',1,gen_random_uuid(),'{"enabled":false,"rules":"private"}')->>'revision'='2','disable preserves modules');
select pg_temp.lib_assert(public.jobin_quote_library_read('module','1')->'value'->>'archived'='true','module still stored');
select set_config('request.jwt.claim.sub','b2222222-2222-4222-8222-222222222222',true);
select set_config('request.jwt.claims','{"session_id":"b2222222-bbbb-4222-8222-222222222222"}',true);
select pg_temp.lib_assert(public.jobin_quote_library_read('module','1') is null,'company cannot read other account');
select pg_temp.lib_assert(public.jobin_quote_library_list('template',null,32)='[]'::jsonb,'company cannot list other templates');
select pg_temp.lib_expect($q$select public.jobin_quote_library_save('module','1',2,gen_random_uuid(),current_setting('test.lib.module')::jsonb)$q$,'40001');
select pg_temp.lib_assert(public.jobin_quote_library_save('module','1',0,gen_random_uuid(),current_setting('test.lib.module')::jsonb)->>'revision'='1','same local ID isolated by owner');
reset role;
delete from auth.sessions where id='b2222222-bbbb-4222-8222-222222222222';
set local role authenticated;
select pg_temp.lib_expect($q$select public.jobin_quote_library_read('module','1')$q$,'42501');
select pg_temp.lib_expect($q$select public.jobin_quote_library_list('module',null,20)$q$,'42501');
select set_config('request.jwt.claim.sub','a1111111-1111-4111-8111-111111111111',true);
select set_config('request.jwt.claims','{"session_id":"a1111111-aaaa-4111-8111-111111111111"}',true);
select pg_temp.lib_assert(public.jobin_quote_library_save('settings','settings',2,gen_random_uuid(),'{"enabled":true,"rules":"private","moduleOrder":[3,1]}')->'value'->'moduleOrder'='[3,1]'::jsonb,'order stored');
select pg_temp.lib_expect($q$select public.jobin_quote_library_save('settings','settings',3,gen_random_uuid(),'{"enabled":true,"rules":"","moduleOrder":[1,1]}')$q$,'22023');
select pg_temp.lib_expect($q$select public.jobin_quote_library_remove('module','1',2,gen_random_uuid())$q$,'22023');
select pg_temp.lib_assert(public.jobin_quote_library_save('module','3',0,gen_random_uuid(), '{"id":3,"name":"Empty","fields":[],"archived":false,"entries":[]}')->>'revision'='1','empty module created');
select pg_temp.lib_expect($q$select public.jobin_quote_library_remove('module','3',2,gen_random_uuid())$q$,'40001');
select pg_temp.lib_assert(public.jobin_quote_library_remove('module','3',1,'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'),'empty module deleted');
select pg_temp.lib_assert(public.jobin_quote_library_remove('module','3',1,'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'),'delete retry safe');
select pg_temp.lib_assert(public.jobin_quote_library_read('module','3') is null,'deleted module inaccessible');
select pg_temp.lib_expect($q$select public.jobin_quote_library_save('module','3',0,gen_random_uuid(),'{"id":3,"name":"Empty","fields":[],"archived":false,"entries":[]}')$q$,'42501');
select pg_temp.lib_assert(public.jobin_quote_library_remove('template','custom-1',1,gen_random_uuid()),'private template deleted');
select pg_temp.lib_assert(public.jobin_quote_library_list('template',null,20)='[]'::jsonb,'deleted template not listed');
reset role;
select pg_temp.lib_assert(not exists(select 1 from private.jobin_quote_library_items where deleted and value<>'{}'::jsonb),'deleted private payload erased');
select pg_temp.lib_assert(not has_function_privilege('anon','public.jobin_quote_library_remove(text,text,bigint,uuid)','EXECUTE'),'anon cannot remove');
rollback;
