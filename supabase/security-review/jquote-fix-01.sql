-- JQUOTE-FIX-01: additive candidate, never an automatic hosted migration.
-- Apply after the seven approved JQuote files; existing signature/ACL and callers preserved.
create or replace function private.jobin_service_case_list(filter_name text,after_id uuid,page_size integer) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=private.jobin_quote_draft_actor(); direction text; state_filter text;
begin
 if filter_name is null or filter_name not in ('all','new','active','closed','requester:all','requester:new','requester:active','requester:closed','recipient:all','recipient:new','recipient:active','recipient:closed') or page_size is null or page_size not between 1 and 50
 then raise exception 'Invalid case list' using errcode='22023';end if;
 direction:=case when strpos(filter_name,':')>0 then split_part(filter_name,':',1) else null end;
 state_filter:=case when direction is null then filter_name else split_part(filter_name,':',2) end;
 return coalesce((select jsonb_agg(q.summary order by q.id) from
 (select x.id,jsonb_build_object('id',x.id,'revision',x.revision,'status',x.status,'createdAt',x.created_at,
 'updatedAt',x.updated_at,'kind',x.request->>'kind','role',case when actor=x.requester_id then 'requester' else 'recipient' end,
 'counterpartyId',case when actor=x.requester_id then x.recipient_id else x.requester_id end) summary
 from private.jobin_service_cases x where actor in (x.requester_id,x.recipient_id) and (after_id is null or x.id>after_id)
 and (direction is null or (direction='requester' and actor=x.requester_id) or (direction='recipient' and actor=x.recipient_id))
 and (state_filter='all' or (state_filter='new' and x.status='new') or (state_filter='active' and x.status in ('information','review','sent')) or (state_filter='closed' and x.status in ('accepted','rejected','expired','cancelled')))
 and private.jobin_service_case_pair_ok(x.requester_id,x.recipient_id)
 order by x.id limit page_size) q),'[]'::jsonb);
end $fn$;
-- One aggregate over the same authorized requester cases; no private draft,
-- hidden item prices or counterparty data beyond existing case projections.
create function private.jobin_service_client_overview() returns jsonb
language plpgsql stable security definer set search_path='' as $fn$
declare actor uuid:=private.jobin_quote_draft_actor();
begin
 return (with visible as materialized (
  select c.id,c.revision,c.status,c.created_at,c.updated_at,c.recipient_id,c.request->>'kind' as kind
  from private.jobin_service_cases c
  where c.requester_id=actor and private.jobin_service_case_pair_ok(c.requester_id,c.recipient_id)
 ), quoted as materialized (
  select v.*,q.sent_at as quote_time
  from visible v join lateral (select x.sent_at from private.jobin_quote_versions x
   where x.case_id=v.id order by x.version desc limit 1) q on true
 ), recent as (
  select * from quoted order by quote_time desc,id desc limit 5
 )
 select jsonb_build_object(
  'requested',(select count(*) from visible),
  'quoted',(select count(*) from quoted),
  'pending',(select count(*) from visible where status in ('new','information','review','sent')),
  'accepted',(select count(*) from visible where status='accepted'),
  'rejected',(select count(*) from visible where status='rejected'),
  'recent',coalesce((select jsonb_agg(jsonb_build_object('id',id,'revision',revision,'status',status,
   'createdAt',created_at,'updatedAt',updated_at,'kind',kind,'role','requester','counterpartyId',recipient_id)
   order by quote_time desc,id desc) from recent),'[]'::jsonb)));
end $fn$;
create function public.jobin_service_client_overview() returns jsonb
language sql stable security invoker set search_path='' as $rpc$
 select private.jobin_service_client_overview();
$rpc$;
revoke all on function private.jobin_service_client_overview(),public.jobin_service_client_overview() from public,anon,authenticated,service_role;
grant execute on function private.jobin_service_client_overview(),public.jobin_service_client_overview() to authenticated;
notify pgrst,'reload schema';
