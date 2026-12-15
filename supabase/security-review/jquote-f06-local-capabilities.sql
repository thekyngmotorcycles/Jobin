-- F06 companion candidate, not an automatic migration. Execute after F01–F05
-- SQL in a local database (or only with a separate hosted activation approval).
create function public.jobin_service_receiving_read() returns boolean
language sql security invoker set search_path='' as $rpc$
 select private.jobin_service_receiving_read();
$rpc$;
create function public.jobin_service_receiving_set(enabled boolean) returns boolean
language sql security invoker set search_path='' as $rpc$
 select private.jobin_service_receiving_set($1);
$rpc$;
revoke all on function public.jobin_service_receiving_read(),public.jobin_service_receiving_set(boolean)
 from public,anon,authenticated,service_role;
grant execute on function
 public.jobin_service_receiving_read(),public.jobin_service_receiving_set(boolean),
 public.jobin_service_case_create(uuid,jsonb),public.jobin_service_case_read(uuid),
 public.jobin_service_case_list(text,uuid,integer),public.jobin_service_case_transition(uuid,bigint,uuid,text),
 public.jobin_quote_draft_list_for_case(uuid,uuid,integer),public.jobin_quote_draft_save_for_case(uuid,uuid,bigint,uuid,bigint,jsonb),
 public.jobin_quote_version_list(uuid,bigint,integer),public.jobin_quote_version_read(uuid,uuid),
 public.jobin_quote_version_send(uuid,bigint,uuid,bigint,bigint,timestamptz,uuid),
 public.jobin_quote_version_decide(uuid,uuid,bigint,bigint,text,uuid)
 to authenticated;
grant execute on function
 private.jobin_service_receiving_read(),private.jobin_service_receiving_set(boolean),
 private.jobin_service_case_create(uuid,jsonb),private.jobin_service_case_read(uuid),
 private.jobin_service_case_list(text,uuid,integer),private.jobin_service_case_transition(uuid,bigint,uuid,text),
 private.jobin_quote_draft_list_for_case(uuid,uuid,integer),private.jobin_quote_draft_save_for_case(uuid,uuid,bigint,uuid,bigint,jsonb),
 private.jobin_quote_version_list(uuid,bigint,integer),private.jobin_quote_version_read(uuid,uuid),
 private.jobin_quote_version_send(uuid,bigint,uuid,bigint,bigint,timestamptz,uuid),
 private.jobin_quote_version_decide(uuid,uuid,bigint,bigint,text,uuid)
 to authenticated;
