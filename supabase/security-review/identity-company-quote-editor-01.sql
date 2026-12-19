-- Candidate after identity-company-quote-cases-01. Shared implementations
-- preserve legacy RPC signatures and original validation/calculation rules.
-- Effective business ID is data scope only, never auth.uid() or a fake login.
-- All _as implementations are private and non-executable by clients.
-- Existing pilot remains empty until the full end-to-end rollout is approved.

create function private.jobin_quote_draft_read_as(p_company uuid,target uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.jobin_quote_draft_actor(); effective uuid:=actor; answer jsonb;
begin
 if p_company is not null then
  actor:=private.jobin_company_quote_actor(p_company);
  effective:=p_company;
 end if;
 select jsonb_build_object('id',d.id,'revision',d.revision,'draft',d.draft) into answer
 from private.jobin_quote_drafts d where d.id=target and d.owner_id=effective;
 return answer;
end $$;
revoke all on function private.jobin_quote_draft_read_as(uuid,uuid) from public,anon,authenticated,service_role;
create or replace function private.jobin_quote_draft_read(target uuid) returns jsonb
language sql security definer set search_path='' as $wrap$select private.jobin_quote_draft_read_as(null,$1)$wrap$;
create function private.jobin_company_quote_draft_read(p_company uuid,target uuid) returns jsonb
language plpgsql security definer set search_path='' as $wrap$
begin
 if p_company is null then raise exception 'Company quote unavailable' using errcode='42501';end if;
 return private.jobin_quote_draft_read_as(p_company,$2);
end $wrap$;
create function public.jobin_company_quote_draft_read(p_company uuid,target uuid) returns jsonb
language sql security invoker set search_path='' as $api$select private.jobin_company_quote_draft_read($1,$2)$api$;
revoke all on function private.jobin_company_quote_draft_read(uuid,uuid),public.jobin_company_quote_draft_read(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function private.jobin_company_quote_draft_read(uuid,uuid),public.jobin_company_quote_draft_read(uuid,uuid) to authenticated;

create function private.jobin_quote_draft_save_as(p_company uuid,op uuid,target uuid,expected bigint,payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.jobin_quote_draft_actor(); effective uuid:=actor; cmd jsonb; prior private.jobin_quote_draft_operations%rowtype; saved private.jobin_quote_drafts%rowtype; answer jsonb;
begin
 if p_company is not null then
  perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));
  actor:=private.jobin_company_quote_actor(p_company);
  effective:=p_company;
 end if;
 if op is null or op='00000000-0000-0000-0000-000000000000'::uuid
 or (target is null and expected is not null)
 or (target is not null and (expected is null or expected<1 or expected>=9007199254740991))
 then raise exception 'Invalid operation' using errcode='22023';end if;
 perform private.jobin_quote_draft_validate(payload);
 cmd:=jsonb_build_object('id',target,'expected',expected);
 -- Transaction lock serializes repeated operations for this account; no client owner parameter.
 perform pg_advisory_xact_lock(hashtextextended('jobin_quote_draft:'||effective::text,0));
 if p_company is null then perform private.jobin_quote_draft_actor();else perform private.jobin_company_quote_actor(p_company);end if;
 select * into prior from private.jobin_quote_draft_operations o where o.owner_id=effective and o.operation_id=op;
 if found then
  if prior.result->>'deleted'='true' then raise exception 'Draft unavailable' using errcode='42501';end if;
  if prior.command<>cmd or prior.result->'draft'<>payload then raise exception 'Operation reused with different payload' using errcode='22023';end if;
  return prior.result;
 end if;
 if target is null then
  insert into private.jobin_quote_drafts(owner_id,draft) values(effective,payload) returning * into saved;
 else
  select * into saved from private.jobin_quote_drafts d where d.id=target and d.owner_id=effective for update;
  if not found then raise exception 'Draft unavailable' using errcode='42501';end if;
  if saved.revision<>expected then raise exception 'Draft revision conflict' using errcode='40001';end if;
  update private.jobin_quote_drafts d set draft=payload,revision=revision+1,updated_at=now()
   where d.id=target and d.owner_id=effective returning * into saved;
 end if;
 answer:=jsonb_build_object('id',saved.id,'revision',saved.revision,'draft',saved.draft);
 insert into private.jobin_quote_draft_operations(owner_id,operation_id,command,result) values(effective,op,cmd,answer);
 return answer;
end $$;
revoke all on function private.jobin_quote_draft_save_as(uuid,uuid,uuid,bigint,jsonb) from public,anon,authenticated,service_role;
create or replace function private.jobin_quote_draft_save(op uuid,target uuid,expected bigint,payload jsonb) returns jsonb
language sql security definer set search_path='' as $wrap$select private.jobin_quote_draft_save_as(null,$1,$2,$3,$4)$wrap$;
create function private.jobin_company_quote_draft_save(p_company uuid,op uuid,target uuid,expected bigint,payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $wrap$
begin
 if p_company is null then raise exception 'Company quote unavailable' using errcode='42501';end if;
 return private.jobin_quote_draft_save_as(p_company,$2,$3,$4,$5);
end $wrap$;
create function public.jobin_company_quote_draft_save(p_company uuid,op uuid,target uuid,expected bigint,payload jsonb) returns jsonb
language sql security invoker set search_path='' as $api$select private.jobin_company_quote_draft_save($1,$2,$3,$4,$5)$api$;
revoke all on function private.jobin_company_quote_draft_save(uuid,uuid,uuid,bigint,jsonb),public.jobin_company_quote_draft_save(uuid,uuid,uuid,bigint,jsonb) from public,anon,authenticated,service_role;
grant execute on function private.jobin_company_quote_draft_save(uuid,uuid,uuid,bigint,jsonb),public.jobin_company_quote_draft_save(uuid,uuid,uuid,bigint,jsonb) to authenticated;

create function private.jobin_quote_draft_delete_as(p_company uuid,target uuid,expected bigint) returns boolean
language plpgsql security definer set search_path='' as $delete$
declare actor uuid:=private.jobin_quote_draft_actor(); effective uuid:=actor; saved private.jobin_quote_drafts%rowtype;
begin
 if p_company is not null then
  perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));
  actor:=private.jobin_company_quote_actor(p_company);
  effective:=p_company;
 end if;
 if target is null or expected is null or expected<1 then raise exception 'Invalid draft delete' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_quote_draft:'||effective::text,0));
 if p_company is null then perform private.jobin_quote_draft_actor();else perform private.jobin_company_quote_actor(p_company);end if;
 select * into saved from private.jobin_quote_drafts d where d.id=target and d.owner_id=effective for update;
 if not found then return false;end if;
 if saved.revision<>expected then raise exception 'Draft revision conflict' using errcode='40001';end if;
 update private.jobin_quote_draft_operations o set result=jsonb_build_object('id',target,'deleted',true)
 where o.owner_id=effective and o.result->>'id'=target::text;
 delete from private.jobin_quote_drafts d where d.id=target and d.owner_id=effective;
 return true;
end $delete$;
revoke all on function private.jobin_quote_draft_delete_as(uuid,uuid,bigint) from public,anon,authenticated,service_role;
create or replace function private.jobin_quote_draft_delete(target uuid,expected bigint) returns boolean
language sql security definer set search_path='' as $wrap$select private.jobin_quote_draft_delete_as(null,$1,$2)$wrap$;
create function private.jobin_company_quote_draft_delete(p_company uuid,target uuid,expected bigint) returns boolean
language plpgsql security definer set search_path='' as $wrap$
begin
 if p_company is null then raise exception 'Company quote unavailable' using errcode='42501';end if;
 return private.jobin_quote_draft_delete_as(p_company,$2,$3);
end $wrap$;
create function public.jobin_company_quote_draft_delete(p_company uuid,target uuid,expected bigint) returns boolean
language sql security invoker set search_path='' as $api$select private.jobin_company_quote_draft_delete($1,$2,$3)$api$;
revoke all on function private.jobin_company_quote_draft_delete(uuid,uuid,bigint),public.jobin_company_quote_draft_delete(uuid,uuid,bigint) from public,anon,authenticated,service_role;
grant execute on function private.jobin_company_quote_draft_delete(uuid,uuid,bigint),public.jobin_company_quote_draft_delete(uuid,uuid,bigint) to authenticated;

create function private.jobin_quote_draft_list_as(p_company uuid,after_id uuid,page_size integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.jobin_quote_draft_actor(); effective uuid:=actor;
begin
 if p_company is not null then
  actor:=private.jobin_company_quote_actor(p_company);
  effective:=p_company;
 end if;
 if page_size is null or page_size<1 or page_size>50 then raise exception 'Invalid page size' using errcode='22023';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'revision',q.revision,'updatedAt',q.updated_at) order by q.id)
 from (select d.id,d.revision,d.updated_at from private.jobin_quote_drafts d
 where d.owner_id=effective and (after_id is null or d.id>after_id) order by d.id limit page_size) q),'[]'::jsonb);
end $$;
revoke all on function private.jobin_quote_draft_list_as(uuid,uuid,integer) from public,anon,authenticated,service_role;
create or replace function private.jobin_quote_draft_list(after_id uuid,page_size integer) returns jsonb
language sql security definer set search_path='' as $wrap$select private.jobin_quote_draft_list_as(null,$1,$2)$wrap$;
create function private.jobin_company_quote_draft_list(p_company uuid,after_id uuid,page_size integer) returns jsonb
language plpgsql security definer set search_path='' as $wrap$
begin
 if p_company is null then raise exception 'Company quote unavailable' using errcode='42501';end if;
 return private.jobin_quote_draft_list_as(p_company,$2,$3);
end $wrap$;
create function public.jobin_company_quote_draft_list(p_company uuid,after_id uuid,page_size integer) returns jsonb
language sql security invoker set search_path='' as $api$select private.jobin_company_quote_draft_list($1,$2,$3)$api$;
revoke all on function private.jobin_company_quote_draft_list(uuid,uuid,integer),public.jobin_company_quote_draft_list(uuid,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function private.jobin_company_quote_draft_list(uuid,uuid,integer),public.jobin_company_quote_draft_list(uuid,uuid,integer) to authenticated;

create function private.jobin_quote_library_read_as(p_company uuid,k text,item text) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=private.jobin_quote_draft_actor(); effective uuid:=actor; answer jsonb;
begin
 if p_company is not null then
  actor:=private.jobin_company_quote_actor(p_company);
  effective:=p_company;
 end if;
 select jsonb_build_object('revision',i.revision,'value',i.value) into answer
 from private.jobin_quote_library_items i where i.owner_id=effective and i.kind=k and i.item_key=item and not i.deleted;
 return answer;
end $fn$;
revoke all on function private.jobin_quote_library_read_as(uuid,text,text) from public,anon,authenticated,service_role;
create or replace function private.jobin_quote_library_read(k text,item text) returns jsonb
language sql security definer set search_path='' as $wrap$select private.jobin_quote_library_read_as(null,$1,$2)$wrap$;
create function private.jobin_company_quote_library_read(p_company uuid,k text,item text) returns jsonb
language plpgsql security definer set search_path='' as $wrap$
begin
 if p_company is null then raise exception 'Company quote unavailable' using errcode='42501';end if;
 return private.jobin_quote_library_read_as(p_company,$2,$3);
end $wrap$;
create function public.jobin_company_quote_library_read(p_company uuid,k text,item text) returns jsonb
language sql security invoker set search_path='' as $api$select private.jobin_company_quote_library_read($1,$2,$3)$api$;
revoke all on function private.jobin_company_quote_library_read(uuid,text,text),public.jobin_company_quote_library_read(uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function private.jobin_company_quote_library_read(uuid,text,text),public.jobin_company_quote_library_read(uuid,text,text) to authenticated;

create function private.jobin_quote_library_save_as(p_company uuid,k text,item text,expected bigint,op uuid,payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=private.jobin_quote_draft_actor(); effective uuid:=actor; saved private.jobin_quote_library_items%rowtype;
begin
 if p_company is not null then
  perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));
  actor:=private.jobin_company_quote_actor(p_company);
  effective:=p_company;
 end if;
 if expected is null or expected<0 or expected>=9007199254740991 or op is null or op='00000000-0000-0000-0000-000000000000'::uuid
 then raise exception 'Invalid library write' using errcode='22023';end if;
 perform private.jobin_quote_library_validate(k,item,payload);
 perform pg_advisory_xact_lock(hashtextextended('jobin_quote_library:'||effective::text,0));
 if p_company is null then perform private.jobin_quote_draft_actor();else perform private.jobin_company_quote_actor(p_company);end if;
 select * into saved from private.jobin_quote_library_items i where i.owner_id=effective and i.kind=k and i.item_key=item for update;
 if found then
  if saved.deleted then raise exception 'Library item unavailable' using errcode='42501';end if;
  if saved.last_operation=op then
   if saved.revision<>expected+1 or saved.value<>payload then raise exception 'Operation reused' using errcode='22023';end if;
   return jsonb_build_object('revision',saved.revision,'value',saved.value);
  end if;
  if saved.revision<>expected then raise exception 'Library revision conflict' using errcode='40001';end if;
  -- No deletion/recreation API yet. Module edits use optimistic revision and an explicit full module.
  update private.jobin_quote_library_items i set value=payload,revision=i.revision+1,last_operation=op
   where i.owner_id=effective and i.kind=k and i.item_key=item returning * into saved;
 else
  if expected<>0 then raise exception 'Library item unavailable' using errcode='40001';end if;
  if (k='module' and (select count(*) from private.jobin_quote_library_items i where i.owner_id=effective and i.kind=k and not i.deleted)>=32)
   or (k='template' and (select count(*) from private.jobin_quote_library_items i where i.owner_id=effective and i.kind=k and not i.deleted)>=24)
   then raise exception 'Library capacity' using errcode='22023';end if;
  insert into private.jobin_quote_library_items(owner_id,kind,item_key,revision,value,last_operation)
   values(effective,k,item,1,payload,op) returning * into saved;
 end if;
 return jsonb_build_object('revision',saved.revision,'value',saved.value);
end $fn$;
revoke all on function private.jobin_quote_library_save_as(uuid,text,text,bigint,uuid,jsonb) from public,anon,authenticated,service_role;
create or replace function private.jobin_quote_library_save(k text,item text,expected bigint,op uuid,payload jsonb) returns jsonb
language sql security definer set search_path='' as $wrap$select private.jobin_quote_library_save_as(null,$1,$2,$3,$4,$5)$wrap$;
create function private.jobin_company_quote_library_save(p_company uuid,k text,item text,expected bigint,op uuid,payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $wrap$
begin
 if p_company is null then raise exception 'Company quote unavailable' using errcode='42501';end if;
 return private.jobin_quote_library_save_as(p_company,$2,$3,$4,$5,$6);
end $wrap$;
create function public.jobin_company_quote_library_save(p_company uuid,k text,item text,expected bigint,op uuid,payload jsonb) returns jsonb
language sql security invoker set search_path='' as $api$select private.jobin_company_quote_library_save($1,$2,$3,$4,$5,$6)$api$;
revoke all on function private.jobin_company_quote_library_save(uuid,text,text,bigint,uuid,jsonb),public.jobin_company_quote_library_save(uuid,text,text,bigint,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function private.jobin_company_quote_library_save(uuid,text,text,bigint,uuid,jsonb),public.jobin_company_quote_library_save(uuid,text,text,bigint,uuid,jsonb) to authenticated;

create function private.jobin_quote_library_list_as(p_company uuid,k text,after_key text,page_size integer) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=private.jobin_quote_draft_actor(); effective uuid:=actor;
begin
 if p_company is not null then
  actor:=private.jobin_company_quote_actor(p_company);
  effective:=p_company;
 end if;
 if k is null or k not in ('module','template') or page_size is null or page_size not between 1 and 32
 then raise exception 'Invalid list' using errcode='22023';end if;
 return coalesce((select jsonb_agg(q.summary order by q.item_key collate "C") from
 (select i.item_key,case when k='module' then (i.value-'entries')||jsonb_build_object('entryCount',jsonb_array_length(i.value->'entries'),'revision',i.revision)
 else jsonb_build_object('id',i.value->'id','name',i.value->'name') end as summary
 from private.jobin_quote_library_items i where i.owner_id=effective and i.kind=k and not i.deleted
 and (after_key is null or i.item_key collate "C">after_key collate "C") order by i.item_key collate "C" limit page_size) q),'[]'::jsonb);
end $fn$;
revoke all on function private.jobin_quote_library_list_as(uuid,text,text,integer) from public,anon,authenticated,service_role;
create or replace function private.jobin_quote_library_list(k text,after_key text,page_size integer) returns jsonb
language sql security definer set search_path='' as $wrap$select private.jobin_quote_library_list_as(null,$1,$2,$3)$wrap$;
create function private.jobin_company_quote_library_list(p_company uuid,k text,after_key text,page_size integer) returns jsonb
language plpgsql security definer set search_path='' as $wrap$
begin
 if p_company is null then raise exception 'Company quote unavailable' using errcode='42501';end if;
 return private.jobin_quote_library_list_as(p_company,$2,$3,$4);
end $wrap$;
create function public.jobin_company_quote_library_list(p_company uuid,k text,after_key text,page_size integer) returns jsonb
language sql security invoker set search_path='' as $api$select private.jobin_company_quote_library_list($1,$2,$3,$4)$api$;
revoke all on function private.jobin_company_quote_library_list(uuid,text,text,integer),public.jobin_company_quote_library_list(uuid,text,text,integer) from public,anon,authenticated,service_role;
grant execute on function private.jobin_company_quote_library_list(uuid,text,text,integer),public.jobin_company_quote_library_list(uuid,text,text,integer) to authenticated;

create function private.jobin_quote_library_remove_as(p_company uuid,k text,item text,expected bigint,op uuid) returns boolean
language plpgsql security definer set search_path='' as $remove$
declare actor uuid:=private.jobin_quote_draft_actor(); effective uuid:=actor; saved private.jobin_quote_library_items%rowtype;
begin
 if p_company is not null then
  perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));
  actor:=private.jobin_company_quote_actor(p_company);
  effective:=p_company;
 end if;
 if k is null or k not in ('module','template') or item is null or expected is null or expected<1 or expected>=9007199254740991
 or op is null or op='00000000-0000-0000-0000-000000000000'::uuid then raise exception 'Invalid library delete' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_quote_library:'||effective::text,0));
 if p_company is null then perform private.jobin_quote_draft_actor();else perform private.jobin_company_quote_actor(p_company);end if;
 select * into saved from private.jobin_quote_library_items i where i.owner_id=effective and i.kind=k and i.item_key=item for update;
 if not found then return false;end if;
 if saved.deleted then return saved.last_operation=op and saved.revision=expected+1;end if;
 if saved.revision<>expected then raise exception 'Library revision conflict' using errcode='40001';end if;
 if saved.last_operation=op then raise exception 'Operation reused' using errcode='22023';end if;
 if k='module' and jsonb_array_length(saved.value->'entries')<>0 then raise exception 'Archive nonempty module' using errcode='22023';end if;
 update private.jobin_quote_library_items i set deleted=true,value='{}'::jsonb,revision=i.revision+1,last_operation=op
 where i.owner_id=effective and i.kind=k and i.item_key=item;
 return true;
end $remove$;
revoke all on function private.jobin_quote_library_remove_as(uuid,text,text,bigint,uuid) from public,anon,authenticated,service_role;
create or replace function private.jobin_quote_library_remove(k text,item text,expected bigint,op uuid) returns boolean
language sql security definer set search_path='' as $wrap$select private.jobin_quote_library_remove_as(null,$1,$2,$3,$4)$wrap$;
create function private.jobin_company_quote_library_remove(p_company uuid,k text,item text,expected bigint,op uuid) returns boolean
language plpgsql security definer set search_path='' as $wrap$
begin
 if p_company is null then raise exception 'Company quote unavailable' using errcode='42501';end if;
 return private.jobin_quote_library_remove_as(p_company,$2,$3,$4,$5);
end $wrap$;
create function public.jobin_company_quote_library_remove(p_company uuid,k text,item text,expected bigint,op uuid) returns boolean
language sql security invoker set search_path='' as $api$select private.jobin_company_quote_library_remove($1,$2,$3,$4,$5)$api$;
revoke all on function private.jobin_company_quote_library_remove(uuid,text,text,bigint,uuid),public.jobin_company_quote_library_remove(uuid,text,text,bigint,uuid) from public,anon,authenticated,service_role;
grant execute on function private.jobin_company_quote_library_remove(uuid,text,text,bigint,uuid),public.jobin_company_quote_library_remove(uuid,text,text,bigint,uuid) to authenticated;

create function private.jobin_quote_draft_save_for_case_as(p_company uuid,op uuid,target uuid,expected bigint,target_case uuid,expected_case bigint,payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=private.jobin_quote_draft_actor(); effective uuid:=actor; c private.jobin_service_cases%rowtype;
 saved private.jobin_quote_drafts%rowtype; prior private.jobin_quote_draft_operations%rowtype; cmd jsonb; answer jsonb;
begin
 if p_company is not null then
  perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));
  actor:=private.jobin_company_quote_actor(p_company);
  effective:=p_company;
 end if;
 if op is null or op='00000000-0000-0000-0000-000000000000'::uuid or target is null
 or target_case is null or expected is null or expected not between 1 and 9007199254740990
 or expected_case is null or expected_case not between 1 and 9007199254740991
 or jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>131072
 or jsonb_typeof(payload->'caseId') is distinct from 'string'
 or jsonb_typeof(payload->'recipientId') is distinct from 'string'
 then raise exception 'Invalid bound draft command' using errcode='22023';end if;
 -- Preserve the strict F01 shape and all bounds. Validate binding separately.
 perform private.jobin_quote_draft_validate(payload||'{"caseId":null,"recipientId":null}'::jsonb);
 select * into c from private.jobin_service_cases x where x.id=target_case and x.recipient_id=effective and (p_company is null or x.requester_id<>actor) for share;
 if not found then raise exception 'Case unavailable' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_quote_draft:'||effective::text,0));
 if p_company is null then perform private.jobin_quote_draft_actor();else perform private.jobin_company_quote_actor(p_company);end if;
 if not private.jobin_service_case_pair_ok(c.requester_id,c.recipient_id)
 or not private.jobin_service_provider_eligible(effective)
 or c.status not in ('review','sent','accepted','rejected','expired')
 or payload->>'caseId' is distinct from c.id::text
 or payload->>'recipientId' is distinct from c.requester_id::text
 then raise exception 'Case unavailable' using errcode='42501';end if;
 if c.revision<>expected_case then raise exception 'Case revision conflict' using errcode='40001';end if;
 select * into saved from private.jobin_quote_drafts x where x.id=target and x.owner_id=effective for update;
 if not found then raise exception 'Draft unavailable' using errcode='42501';end if;
 if (saved.draft->'caseId'<>'null'::jsonb or saved.draft->'recipientId'<>'null'::jsonb)
 and (saved.draft->>'caseId' is distinct from c.id::text or saved.draft->>'recipientId' is distinct from c.requester_id::text)
 then raise exception 'Draft binding immutable' using errcode='42501';end if;
 cmd:=jsonb_build_object('kind','save_for_case','id',target,'expected',expected,'caseId',target_case,'expectedCase',expected_case);
 select * into prior from private.jobin_quote_draft_operations x where x.owner_id=effective and x.operation_id=op;
 if found then
  if prior.result->>'deleted'='true' then raise exception 'Draft unavailable' using errcode='42501';end if;
  if prior.command<>cmd or prior.result->'draft' is distinct from payload then raise exception 'Operation reused' using errcode='22023';end if;
  if saved.revision<>expected+1 or saved.draft is distinct from payload then raise exception 'Draft revision conflict' using errcode='40001';end if;
  return prior.result;
 end if;
 if saved.revision<>expected then raise exception 'Draft revision conflict' using errcode='40001';end if;
 if p_company is null then perform private.jobin_quote_draft_actor();else perform private.jobin_company_quote_actor(p_company);end if;
 update private.jobin_quote_drafts x set draft=payload,revision=x.revision+1,updated_at=greatest(x.updated_at,clock_timestamp())
 where x.id=target and x.owner_id=effective returning * into saved;
 answer:=jsonb_build_object('id',saved.id,'revision',saved.revision,'draft',saved.draft);
 insert into private.jobin_quote_draft_operations(owner_id,operation_id,command,result) values(effective,op,cmd,answer);
 return answer;
end $fn$;
revoke all on function private.jobin_quote_draft_save_for_case_as(uuid,uuid,uuid,bigint,uuid,bigint,jsonb) from public,anon,authenticated,service_role;
create or replace function private.jobin_quote_draft_save_for_case(op uuid,target uuid,expected bigint,target_case uuid,expected_case bigint,payload jsonb) returns jsonb
language sql security definer set search_path='' as $wrap$select private.jobin_quote_draft_save_for_case_as(null,$1,$2,$3,$4,$5,$6)$wrap$;
create function private.jobin_company_quote_draft_save_for_case(p_company uuid,op uuid,target uuid,expected bigint,target_case uuid,expected_case bigint,payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $wrap$
begin
 if p_company is null then raise exception 'Company quote unavailable' using errcode='42501';end if;
 return private.jobin_quote_draft_save_for_case_as(p_company,$2,$3,$4,$5,$6,$7);
end $wrap$;
create function public.jobin_company_quote_draft_save_for_case(p_company uuid,op uuid,target uuid,expected bigint,target_case uuid,expected_case bigint,payload jsonb) returns jsonb
language sql security invoker set search_path='' as $api$select private.jobin_company_quote_draft_save_for_case($1,$2,$3,$4,$5,$6,$7)$api$;
revoke all on function private.jobin_company_quote_draft_save_for_case(uuid,uuid,uuid,bigint,uuid,bigint,jsonb),public.jobin_company_quote_draft_save_for_case(uuid,uuid,uuid,bigint,uuid,bigint,jsonb) from public,anon,authenticated,service_role;
grant execute on function private.jobin_company_quote_draft_save_for_case(uuid,uuid,uuid,bigint,uuid,bigint,jsonb),public.jobin_company_quote_draft_save_for_case(uuid,uuid,uuid,bigint,uuid,bigint,jsonb) to authenticated;

create function private.jobin_quote_draft_list_for_case_as(p_company uuid,target uuid,after_id uuid,page_size integer) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=private.jobin_quote_draft_actor(); effective uuid:=actor; c private.jobin_service_cases%rowtype;
begin
 if p_company is not null then
  actor:=private.jobin_company_quote_actor(p_company);
  effective:=p_company;
 end if;
 if target is null or page_size is null or page_size not between 1 and 50
 then raise exception 'Invalid draft page' using errcode='22023';end if;
 select * into c from private.jobin_service_cases x where x.id=target and x.recipient_id=effective and (p_company is null or x.requester_id<>actor);
 if not found or c.status not in ('review','sent','accepted','rejected','expired')
 or not private.jobin_service_provider_eligible(effective) or not private.jobin_service_case_pair_ok(c.requester_id,c.recipient_id)
 then return '[]'::jsonb;end if;
 return coalesce((select jsonb_agg(q.summary order by q.id) from
 (select d.id,jsonb_build_object('id',d.id,'caseId',target,'revision',d.revision,'updatedAt',d.updated_at,
 'binding',case when d.draft->>'caseId' is null then 'unbound' else 'case' end) summary
 from private.jobin_quote_drafts d where d.owner_id=effective and (after_id is null or d.id>after_id)
 and ((d.draft->'caseId'='null'::jsonb and d.draft->'recipientId'='null'::jsonb)
 or (d.draft->>'caseId'=target::text and d.draft->>'recipientId'=c.requester_id::text))
 order by d.id limit page_size) q),'[]'::jsonb);
end $fn$;
revoke all on function private.jobin_quote_draft_list_for_case_as(uuid,uuid,uuid,integer) from public,anon,authenticated,service_role;
create or replace function private.jobin_quote_draft_list_for_case(target uuid,after_id uuid,page_size integer) returns jsonb
language sql security definer set search_path='' as $wrap$select private.jobin_quote_draft_list_for_case_as(null,$1,$2,$3)$wrap$;
create function private.jobin_company_quote_draft_list_for_case(p_company uuid,target uuid,after_id uuid,page_size integer) returns jsonb
language plpgsql security definer set search_path='' as $wrap$
begin
 if p_company is null then raise exception 'Company quote unavailable' using errcode='42501';end if;
 return private.jobin_quote_draft_list_for_case_as(p_company,$2,$3,$4);
end $wrap$;
create function public.jobin_company_quote_draft_list_for_case(p_company uuid,target uuid,after_id uuid,page_size integer) returns jsonb
language sql security invoker set search_path='' as $api$select private.jobin_company_quote_draft_list_for_case($1,$2,$3,$4)$api$;
revoke all on function private.jobin_company_quote_draft_list_for_case(uuid,uuid,uuid,integer),public.jobin_company_quote_draft_list_for_case(uuid,uuid,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function private.jobin_company_quote_draft_list_for_case(uuid,uuid,uuid,integer),public.jobin_company_quote_draft_list_for_case(uuid,uuid,uuid,integer) to authenticated;

create function private.jobin_quote_version_send_as(p_company uuid,target uuid,expected_case bigint,target_draft uuid,expected_draft bigint,expected_latest bigint,expiry timestamptz,op uuid) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=private.jobin_quote_draft_actor(); effective uuid:=actor; c private.jobin_service_cases%rowtype; d private.jobin_quote_drafts%rowtype;
 v private.jobin_quote_versions%rowtype; latest bigint; observed timestamptz; snapshot jsonb;
begin
 if p_company is not null then
  perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));
  actor:=private.jobin_company_quote_actor(p_company);
  effective:=p_company;
 end if;
 if target is null or target_draft is null or expected_case is null or expected_case not between 1 and 9007199254740990
 or expected_draft is null or expected_draft not between 1 and 9007199254740991 or expected_latest is null or expected_latest not between 0 and 9007199254740990
 or expiry is null or not isfinite(expiry) or op is null or op='00000000-0000-0000-0000-000000000000'::uuid
 then raise exception 'Invalid quote send' using errcode='22023';end if;
 select * into c from private.jobin_service_cases x where x.id=target and x.recipient_id=effective and (p_company is null or x.requester_id<>actor) for update;
 if not found then raise exception 'Case unavailable' using errcode='42501';end if;
 if p_company is null then perform private.jobin_quote_draft_actor();else perform private.jobin_company_quote_actor(p_company);end if;
 if not private.jobin_service_case_pair_ok(c.requester_id,c.recipient_id) or not private.jobin_service_provider_eligible(effective)
 then raise exception 'Case unavailable' using errcode='42501';end if;
 select * into v from private.jobin_quote_versions x where x.case_id=target and x.send_operation=op;
 if found then
  if p_company is not null and not exists(select 1 from private.jobin_service_case_history h
   where h.case_id=target and h.revision=expected_case+1 and h.operation_id=op and h.actor_id=actor)
  then raise exception 'Quote operation unavailable' using errcode='42501';end if;
  if v.draft_id<>target_draft or v.draft_revision<>expected_draft or v.send_case_revision<>expected_case or v.version<>expected_latest+1 or v.expires_at<>expiry
  then raise exception 'Operation reused' using errcode='22023';end if;
  if c.revision<>expected_case+1 or v.status<>'sent' then raise exception 'Quote revision conflict' using errcode='40001';end if;
  return private.jobin_quote_version_json(v);
 end if;
 if c.revision<>expected_case then raise exception 'Case revision conflict' using errcode='40001';end if;
 select coalesce(max(x.version),0) into latest from private.jobin_quote_versions x where x.case_id=target;
 if latest<>expected_latest then raise exception 'Version conflict' using errcode='40001';end if;
 if (latest=0 and c.status<>'review') or (latest>0 and c.status not in ('review','sent','accepted','rejected','expired'))
 then raise exception 'Case not ready' using errcode='42501';end if;
 select * into d from private.jobin_quote_drafts x where x.id=target_draft and x.owner_id=effective for share;
 if not found then raise exception 'Draft unavailable' using errcode='42501';end if;
 if d.revision<>expected_draft then raise exception 'Draft revision conflict' using errcode='40001';end if;
 if d.draft->>'caseId' is distinct from target::text or d.draft->>'recipientId' is distinct from c.requester_id::text
 then raise exception 'Draft binding unavailable' using errcode='42501';end if;
 snapshot:=private.jobin_quote_customer_snapshot(d.draft);
 if p_company is null then perform private.jobin_quote_draft_actor();else perform private.jobin_company_quote_actor(p_company);end if;
 observed:=date_trunc('milliseconds',clock_timestamp());
 if expiry<=observed or expiry<>date_trunc('milliseconds',expiry) then raise exception 'Invalid quote expiry' using errcode='22023';end if;
 update private.jobin_quote_versions x set status=case when x.expires_at<=observed then 'expired' else 'superseded' end
 where x.case_id=target and x.status='sent';
 insert into private.jobin_quote_versions(case_id,version,draft_id,draft_revision,send_operation,send_case_revision,customer,sent_at,expires_at)
 values(target,latest+1,target_draft,expected_draft,op,expected_case,snapshot,observed,expiry) returning * into v;
 update private.jobin_service_cases x set status='sent',revision=x.revision+1,updated_at=greatest(x.updated_at,observed) where x.id=target;
 insert into private.jobin_service_case_history(case_id,revision,actor_id,operation_id,action,status)
 values(target,expected_case+1,actor,op,'quote_send','sent');
 return private.jobin_quote_version_json(v);
end $fn$;
revoke all on function private.jobin_quote_version_send_as(uuid,uuid,bigint,uuid,bigint,bigint,timestamptz,uuid) from public,anon,authenticated,service_role;
create or replace function private.jobin_quote_version_send(target uuid,expected_case bigint,target_draft uuid,expected_draft bigint,expected_latest bigint,expiry timestamptz,op uuid) returns jsonb
language sql security definer set search_path='' as $wrap$select private.jobin_quote_version_send_as(null,$1,$2,$3,$4,$5,$6,$7)$wrap$;
create function private.jobin_company_quote_version_send(p_company uuid,target uuid,expected_case bigint,target_draft uuid,expected_draft bigint,expected_latest bigint,expiry timestamptz,op uuid) returns jsonb
language plpgsql security definer set search_path='' as $wrap$
begin
 if p_company is null then raise exception 'Company quote unavailable' using errcode='42501';end if;
 return private.jobin_quote_version_send_as(p_company,$2,$3,$4,$5,$6,$7,$8);
end $wrap$;
create function public.jobin_company_quote_version_send(p_company uuid,target uuid,expected_case bigint,target_draft uuid,expected_draft bigint,expected_latest bigint,expiry timestamptz,op uuid) returns jsonb
language sql security invoker set search_path='' as $api$select private.jobin_company_quote_version_send($1,$2,$3,$4,$5,$6,$7,$8)$api$;
revoke all on function private.jobin_company_quote_version_send(uuid,uuid,bigint,uuid,bigint,bigint,timestamptz,uuid),public.jobin_company_quote_version_send(uuid,uuid,bigint,uuid,bigint,bigint,timestamptz,uuid) from public,anon,authenticated,service_role;
grant execute on function private.jobin_company_quote_version_send(uuid,uuid,bigint,uuid,bigint,bigint,timestamptz,uuid),public.jobin_company_quote_version_send(uuid,uuid,bigint,uuid,bigint,bigint,timestamptz,uuid) to authenticated;

create function private.jobin_quote_version_read_as(p_company uuid,target uuid,version_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=private.jobin_quote_draft_actor(); effective uuid:=actor; v private.jobin_quote_versions%rowtype;
begin
 if p_company is not null then
  actor:=private.jobin_company_quote_actor(p_company);
  effective:=p_company;
 end if;
 select x.* into v from private.jobin_quote_versions x join private.jobin_service_cases c on c.id=x.case_id
 where x.case_id=target and x.id=version_id and ((p_company is null and actor in (c.requester_id,c.recipient_id)) or (p_company is not null and c.recipient_id=effective and c.requester_id<>actor)) and private.jobin_service_case_pair_ok(c.requester_id,c.recipient_id);
 if not found then return null;end if;
 return private.jobin_quote_version_json(v);
end $fn$;
revoke all on function private.jobin_quote_version_read_as(uuid,uuid,uuid) from public,anon,authenticated,service_role;
create or replace function private.jobin_quote_version_read(target uuid,version_id uuid) returns jsonb
language sql security definer set search_path='' as $wrap$select private.jobin_quote_version_read_as(null,$1,$2)$wrap$;
create function private.jobin_company_quote_version_read(p_company uuid,target uuid,version_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $wrap$
begin
 if p_company is null then raise exception 'Company quote unavailable' using errcode='42501';end if;
 return private.jobin_quote_version_read_as(p_company,$2,$3);
end $wrap$;
create function public.jobin_company_quote_version_read(p_company uuid,target uuid,version_id uuid) returns jsonb
language sql security invoker set search_path='' as $api$select private.jobin_company_quote_version_read($1,$2,$3)$api$;
revoke all on function private.jobin_company_quote_version_read(uuid,uuid,uuid),public.jobin_company_quote_version_read(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function private.jobin_company_quote_version_read(uuid,uuid,uuid),public.jobin_company_quote_version_read(uuid,uuid,uuid) to authenticated;

create function private.jobin_quote_version_list_as(p_company uuid,target uuid,before_version bigint,page_size integer) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=private.jobin_quote_draft_actor(); effective uuid:=actor;
begin
 if p_company is not null then
  actor:=private.jobin_company_quote_actor(p_company);
  effective:=p_company;
 end if;
 if target is null or page_size is null or page_size not between 1 and 50
 or (before_version is not null and before_version not between 1 and 9007199254740991)
 then raise exception 'Invalid version page' using errcode='22023';end if;
 if not exists(select 1 from private.jobin_service_cases c where c.id=target
 and ((p_company is null and actor in (c.requester_id,c.recipient_id)) or (p_company is not null and c.recipient_id=effective and c.requester_id<>actor)) and private.jobin_service_case_pair_ok(c.requester_id,c.recipient_id))
 then return '[]'::jsonb;end if;
 return coalesce((select jsonb_agg(q.summary order by q.version desc) from
 (select x.version,jsonb_build_object('id',x.id,'caseId',x.case_id,'version',x.version,'status',x.status,
 'sentAt',to_char(x.sent_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
 'expiresAt',to_char(x.expires_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
 'decidedAt',case when x.decided_at is null then null else to_char(x.decided_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') end) summary
 from private.jobin_quote_versions x where x.case_id=target and (before_version is null or x.version<before_version)
 order by x.version desc limit page_size) q),'[]'::jsonb);
end $fn$;
revoke all on function private.jobin_quote_version_list_as(uuid,uuid,bigint,integer) from public,anon,authenticated,service_role;
create or replace function private.jobin_quote_version_list(target uuid,before_version bigint,page_size integer) returns jsonb
language sql security definer set search_path='' as $wrap$select private.jobin_quote_version_list_as(null,$1,$2,$3)$wrap$;
create function private.jobin_company_quote_version_list(p_company uuid,target uuid,before_version bigint,page_size integer) returns jsonb
language plpgsql security definer set search_path='' as $wrap$
begin
 if p_company is null then raise exception 'Company quote unavailable' using errcode='42501';end if;
 return private.jobin_quote_version_list_as(p_company,$2,$3,$4);
end $wrap$;
create function public.jobin_company_quote_version_list(p_company uuid,target uuid,before_version bigint,page_size integer) returns jsonb
language sql security invoker set search_path='' as $api$select private.jobin_company_quote_version_list($1,$2,$3,$4)$api$;
revoke all on function private.jobin_company_quote_version_list(uuid,uuid,bigint,integer),public.jobin_company_quote_version_list(uuid,uuid,bigint,integer) from public,anon,authenticated,service_role;
grant execute on function private.jobin_company_quote_version_list(uuid,uuid,bigint,integer),public.jobin_company_quote_version_list(uuid,uuid,bigint,integer) to authenticated;
notify pgrst,'reload schema';
