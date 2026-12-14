-- JQ-F05 RPC candidate only. Not a migration. Run after drafts/library/cases/versions.
-- No new grants. Public wrappers use invoker rights; private functions keep their own authorization.
-- A separate reviewed activation must grant only required functions, never raw tables.
create function public.jobin_service_case_create(op uuid,payload jsonb) returns jsonb
language sql security invoker set search_path='' as $rpc$
 select private.jobin_service_case_create($1,$2);
$rpc$;
revoke all on function public.jobin_service_case_create(uuid,jsonb) from public,anon,authenticated,service_role;

create function public.jobin_service_case_read(target uuid) returns jsonb
language sql security invoker set search_path='' as $rpc$
 select private.jobin_service_case_read($1);
$rpc$;
revoke all on function public.jobin_service_case_read(uuid) from public,anon,authenticated,service_role;

create function public.jobin_service_case_list(filter_name text,after_id uuid,page_size integer) returns jsonb
language sql security invoker set search_path='' as $rpc$
 select private.jobin_service_case_list($1,$2,$3);
$rpc$;
revoke all on function public.jobin_service_case_list(text,uuid,integer) from public,anon,authenticated,service_role;

create function public.jobin_service_case_transition(target uuid,expected bigint,op uuid,action_name text) returns jsonb
language sql security invoker set search_path='' as $rpc$
 select private.jobin_service_case_transition($1,$2,$3,$4);
$rpc$;
revoke all on function public.jobin_service_case_transition(uuid,bigint,uuid,text) from public,anon,authenticated,service_role;

create function public.jobin_quote_draft_list_for_case(target uuid,after_id uuid,page_size integer) returns jsonb
language sql security invoker set search_path='' as $rpc$
 select private.jobin_quote_draft_list_for_case($1,$2,$3);
$rpc$;
revoke all on function public.jobin_quote_draft_list_for_case(uuid,uuid,integer) from public,anon,authenticated,service_role;

create function public.jobin_quote_draft_save_for_case(op uuid,target uuid,expected bigint,target_case uuid,expected_case bigint,payload jsonb) returns jsonb
language sql security invoker set search_path='' as $rpc$
 select private.jobin_quote_draft_save_for_case($1,$2,$3,$4,$5,$6);
$rpc$;
revoke all on function public.jobin_quote_draft_save_for_case(uuid,uuid,bigint,uuid,bigint,jsonb) from public,anon,authenticated,service_role;

create function public.jobin_quote_version_list(target uuid,before_version bigint,page_size integer) returns jsonb
language sql security invoker set search_path='' as $rpc$
 select private.jobin_quote_version_list($1,$2,$3);
$rpc$;
revoke all on function public.jobin_quote_version_list(uuid,bigint,integer) from public,anon,authenticated,service_role;

create function public.jobin_quote_version_read(target uuid,version_id uuid) returns jsonb
language sql security invoker set search_path='' as $rpc$
 select private.jobin_quote_version_read($1,$2);
$rpc$;
revoke all on function public.jobin_quote_version_read(uuid,uuid) from public,anon,authenticated,service_role;

create function public.jobin_quote_version_send(target uuid,expected_case bigint,target_draft uuid,expected_draft bigint,expected_latest bigint,expiry timestamptz,op uuid) returns jsonb
language sql security invoker set search_path='' as $rpc$
 select private.jobin_quote_version_send($1,$2,$3,$4,$5,$6,$7);
$rpc$;
revoke all on function public.jobin_quote_version_send(uuid,bigint,uuid,bigint,bigint,timestamptz,uuid) from public,anon,authenticated,service_role;

create function public.jobin_quote_version_decide(target uuid,version_id uuid,expected_case bigint,expected_version bigint,decision text,op uuid) returns jsonb
language plpgsql security invoker set search_path='' as $rpc$
begin
 if decision is null or decision not in ('accept','reject') then raise exception 'Invalid customer decision' using errcode='22023';end if;
 return private.jobin_quote_version_decide($1,$2,$3,$4,$5,$6);
end $rpc$;
revoke all on function public.jobin_quote_version_decide(uuid,uuid,bigint,bigint,text,uuid) from public,anon,authenticated,service_role;

