-- Same authorization and projection as v4. No new access grants to tables.
-- Compare complete, already masked rows in one consistent statement. Versions
-- are transport hints, never capabilities. Unavailable rows always return fresh.
create function public.jobeen_saved_jcard_delta(p_known jsonb default '{}'::jsonb)
returns jsonb language plpgsql stable security invoker set search_path='' as $delta$
declare result jsonb;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_known is null or jsonb_typeof(p_known)<>'object' or octet_length(p_known::text)>32768 then
  raise exception 'Invalid Wallet versions' using errcode='22023';
 end if;
 if (select count(*) from jsonb_object_keys(p_known))>250 then
  raise exception 'Too many Wallet versions' using errcode='22023';
 end if;
 with current_rows as materialized (
  select s.target_id::text||':'||s.card_side as key,s.available,s.favorite,s.created_at,to_jsonb(s) as payload
  from public.jobeen_saved_jcard_previews_v4() s where s.saver_id=auth.uid()
 ), versions as (
  select *,encode(sha256(convert_to(payload::text,'UTF8')),'hex') as version from current_rows
 )
 select coalesce(jsonb_agg(
  case when available and p_known->>key=version then
   jsonb_build_object('key',key,'version',version,'available',true)
  else jsonb_build_object('key',key,'version',version,'available',available,'row',payload) end
  order by favorite desc,created_at desc,key),'[]'::jsonb) into result from versions;
 return result;
end
$delta$;
revoke all on function public.jobeen_saved_jcard_delta(jsonb) from public,anon,authenticated;
grant execute on function public.jobeen_saved_jcard_delta(jsonb) to authenticated;
