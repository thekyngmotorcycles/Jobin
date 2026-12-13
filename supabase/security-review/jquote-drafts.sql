-- JQ-F01: SQL candidato para revisión. NO aplicar automáticamente a hosted.
-- Only private drafts. No delegated access, real recipients, cases, send or acceptance.
create table private.jobin_quote_drafts(
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references public.profiles(id) on delete cascade,
 revision bigint not null default 1 check(revision between 1 and 9007199254740991),
 draft jsonb not null,
 updated_at timestamptz not null default now()
);
create index jobin_quote_draft_drafts_owner on private.jobin_quote_drafts(owner_id,id);
alter table private.jobin_quote_drafts enable row level security;
revoke all on private.jobin_quote_drafts from public,anon,authenticated,service_role;
create table private.jobin_quote_draft_operations(
 owner_id uuid not null references public.profiles(id) on delete cascade,
 operation_id uuid not null,
 command jsonb not null,
 result jsonb not null,
 created_at timestamptz not null default now(),
 primary key(owner_id,operation_id)
);
alter table private.jobin_quote_draft_operations enable row level security;
revoke all on private.jobin_quote_draft_operations from public,anon,authenticated,service_role;

create function private.jobin_quote_draft_actor() returns uuid
language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid(); sid text:=auth.jwt()->>'session_id';
begin
 if actor is null or sid is null or sid!~'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}
revoke all on function private.jobin_quote_draft_actor() from public,anon,authenticated,service_role;

-- Reject unknown keys and malformed structure. Unfinished values are permitted in a private draft.
create function private.jobin_quote_draft_validate(d jsonb) returns void
language plpgsql immutable set search_path='' as $$
declare field text; row_value jsonb; line_id numeric; ids numeric[]:='{}';
begin
 if jsonb_typeof(d) is distinct from 'object' or octet_length(d::text)>131072
 or not (d ?& array['recipientId','caseId','currency','lines','discount','tax','warranty','conditions','validity','warrantyPending','conditionsPending'])
 or d-array['recipientId','caseId','currency','lines','discount','tax','warranty','conditions','validity','warrantyPending','conditionsPending']<>'{}'::jsonb
 then raise exception 'Invalid draft' using errcode='22023'; end if;
 foreach field in array array['recipientId','caseId'] loop
  if jsonb_typeof(d->field) is distinct from 'null' and
    (jsonb_typeof(d->field) is distinct from 'string' or (d->>field)!~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' or (d->>field)='00000000-0000-0000-0000-000000000000')
   then raise exception 'Invalid reference' using errcode='22023'; end if;
 end loop;
 if jsonb_typeof(d->'currency') is distinct from 'string' or d->>'currency' not in ('USD','ARS','EUR','MXN','PEN','BRL')
 or jsonb_typeof(d->'warrantyPending') is distinct from 'boolean' or jsonb_typeof(d->'conditionsPending') is distinct from 'boolean'
 or jsonb_typeof(d->'lines') is distinct from 'array'
 then raise exception 'Invalid draft fields' using errcode='22023'; end if;
 foreach field in array array['discount','tax','warranty','conditions','validity'] loop
  if jsonb_typeof(d->field) is distinct from 'string' or char_length(d->>field)>
   (case field when 'discount' then 6 when 'tax' then 6 when 'warranty' then 500 when 'conditions' then 1000 else 160 end)
  then raise exception 'Invalid draft text' using errcode='22023'; end if;
 end loop;
 -- Recipient and case authorization will be connected in JQ-F03; reject them for now.
 if d->'recipientId'<>'null'::jsonb or d->'caseId'<>'null'::jsonb then
  raise exception 'Recipient and case binding unavailable' using errcode='22023';
 end if;
 if jsonb_array_length(d->'lines')>50 then raise exception 'Too many lines' using errcode='22023';end if;
 for row_value in select value from jsonb_array_elements(d->'lines') loop
  if jsonb_typeof(row_value) is distinct from 'object' or not(row_value ?& array['id','description','quantity','unit','price','showPrice'])
  or row_value-array['id','description','quantity','unit','price','showPrice']<>'{}'::jsonb
  or jsonb_typeof(row_value->'id') is distinct from 'number'
  or jsonb_typeof(row_value->'showPrice') is distinct from 'boolean'
  or jsonb_typeof(row_value->'unit') is distinct from 'string'
  or row_value->>'unit' not in ('unidad','hora','servicio','metro','m²','kg','lote','sesión','consulta','proyecto','evento','paquete','mes','día','viaje','km')
  then raise exception 'Invalid line' using errcode='22023';end if;
  line_id:=(row_value->>'id')::numeric;
  if line_id<1 or line_id>9007199254740991 or trunc(line_id)<>line_id or line_id=any(ids)
  then raise exception 'Invalid line ID' using errcode='22023';end if;
  ids:=array_append(ids,line_id);
  foreach field in array array['description','quantity','price'] loop
   if jsonb_typeof(row_value->field) is distinct from 'string' or char_length(row_value->>field)>
    (case field when 'description' then 160 when 'quantity' then 10 else 12 end)
   then raise exception 'Invalid line text' using errcode='22023';end if;
  end loop;
 end loop;
end $$;
revoke all on function private.jobin_quote_draft_validate(jsonb) from public,anon,authenticated,service_role;

create function private.jobin_quote_draft_read(target uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.jobin_quote_draft_actor(); answer jsonb;
begin
 select jsonb_build_object('id',d.id,'revision',d.revision,'draft',d.draft) into answer
 from private.jobin_quote_drafts d where d.id=target and d.owner_id=actor;
 return answer;
end $$;
revoke all on function private.jobin_quote_draft_read(uuid) from public,anon,authenticated,service_role;
grant execute on function private.jobin_quote_draft_read(uuid) to authenticated;

create function private.jobin_quote_draft_save(op uuid, target uuid, expected bigint, payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.jobin_quote_draft_actor(); cmd jsonb; prior private.jobin_quote_draft_operations%rowtype; saved private.jobin_quote_drafts%rowtype; answer jsonb;
begin
 if op is null or op='00000000-0000-0000-0000-000000000000'::uuid
 or (target is null and expected is not null)
 or (target is not null and (expected is null or expected<1 or expected>=9007199254740991))
 then raise exception 'Invalid operation' using errcode='22023';end if;
 perform private.jobin_quote_draft_validate(payload);
 cmd:=jsonb_build_object('id',target,'expected',expected);
 -- Transaction lock serializes repeated operations for this account; no client owner parameter.
 perform pg_advisory_xact_lock(hashtextextended('jobin_quote_draft:'||actor::text,0));
 perform private.jobin_quote_draft_actor();
 select * into prior from private.jobin_quote_draft_operations o where o.owner_id=actor and o.operation_id=op;
 if found then
  if prior.command<>cmd or prior.result->'draft'<>payload then raise exception 'Operation reused with different payload' using errcode='22023';end if;
  return prior.result;
 end if;
 if target is null then
  insert into private.jobin_quote_drafts(owner_id,draft) values(actor,payload) returning * into saved;
 else
  select * into saved from private.jobin_quote_drafts d where d.id=target and d.owner_id=actor for update;
  if not found then raise exception 'Draft unavailable' using errcode='42501';end if;
  if saved.revision<>expected then raise exception 'Draft revision conflict' using errcode='40001';end if;
  update private.jobin_quote_drafts d set draft=payload,revision=revision+1,updated_at=now()
   where d.id=target and d.owner_id=actor returning * into saved;
 end if;
 answer:=jsonb_build_object('id',saved.id,'revision',saved.revision,'draft',saved.draft);
 insert into private.jobin_quote_draft_operations(owner_id,operation_id,command,result) values(actor,op,cmd,answer);
 return answer;
end $$;
revoke all on function private.jobin_quote_draft_save(uuid,uuid,bigint,jsonb) from public,anon,authenticated,service_role;
grant execute on function private.jobin_quote_draft_save(uuid,uuid,bigint,jsonb) to authenticated;
 then
  raise exception 'Draft access unavailable' using errcode='42501';
 end if;
 if not exists(select 1 from auth.sessions s where s.id=sid::uuid and s.user_id=actor and (s.not_after is null or s.not_after>now()))
 or not exists(select 1 from public.profiles p where p.id=actor and p.deactivated_at is null and
  (p.account_type='personal' or (p.account_type='company' and exists(select 1 from public.organizations o where o.profile_id=actor)))) then
  raise exception 'Draft access unavailable' using errcode='42501';
 end if;
 return actor;
end $;
revoke all on function private.jobin_quote_draft_actor() from public,anon,authenticated,service_role;

-- Reject unknown keys and malformed structure. Unfinished values are permitted in a private draft.
create function private.jobin_quote_draft_validate(d jsonb) returns void
language plpgsql immutable set search_path='' as $$
declare field text; row_value jsonb; line_id numeric; ids numeric[]:='{}';
begin
 if jsonb_typeof(d) is distinct from 'object' or octet_length(d::text)>131072
 or not (d ?& array['recipientId','caseId','currency','lines','discount','tax','warranty','conditions','validity','warrantyPending','conditionsPending'])
 or d-array['recipientId','caseId','currency','lines','discount','tax','warranty','conditions','validity','warrantyPending','conditionsPending']<>'{}'::jsonb
 then raise exception 'Invalid draft' using errcode='22023'; end if;
 foreach field in array array['recipientId','caseId'] loop
  if jsonb_typeof(d->field) is distinct from 'null' and
    (jsonb_typeof(d->field) is distinct from 'string' or (d->>field)!~'^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' or (d->>field)='00000000-0000-0000-0000-000000000000')
   then raise exception 'Invalid reference' using errcode='22023'; end if;
 end loop;
 if jsonb_typeof(d->'currency') is distinct from 'string' or d->>'currency' not in ('USD','ARS','EUR','MXN','PEN','BRL')
 or jsonb_typeof(d->'warrantyPending') is distinct from 'boolean' or jsonb_typeof(d->'conditionsPending') is distinct from 'boolean'
 or jsonb_typeof(d->'lines') is distinct from 'array'
 then raise exception 'Invalid draft fields' using errcode='22023'; end if;
 foreach field in array array['discount','tax','warranty','conditions','validity'] loop
  if jsonb_typeof(d->field) is distinct from 'string' or char_length(d->>field)>
   (case field when 'discount' then 6 when 'tax' then 6 when 'warranty' then 500 when 'conditions' then 1000 else 160 end)
  then raise exception 'Invalid draft text' using errcode='22023'; end if;
 end loop;
 if jsonb_array_length(d->'lines')>50 then raise exception 'Too many lines' using errcode='22023';end if;
 for row_value in select value from jsonb_array_elements(d->'lines') loop
  if jsonb_typeof(row_value) is distinct from 'object' or not(row_value ?& array['id','description','quantity','unit','price','showPrice'])
  or row_value-array['id','description','quantity','unit','price','showPrice']<>'{}'::jsonb
  or jsonb_typeof(row_value->'id') is distinct from 'number'
  or jsonb_typeof(row_value->'showPrice') is distinct from 'boolean'
  or jsonb_typeof(row_value->'unit') is distinct from 'string'
  or row_value->>'unit' not in ('unidad','hora','servicio','metro','m²','kg','lote','sesión','consulta','proyecto','evento','paquete','mes','día','viaje','km')
  then raise exception 'Invalid line' using errcode='22023';end if;
  line_id:=(row_value->>'id')::numeric;
  if line_id<1 or line_id>9007199254740991 or trunc(line_id)<>line_id or line_id=any(ids)
  then raise exception 'Invalid line ID' using errcode='22023';end if;
  ids:=array_append(ids,line_id);
  foreach field in array array['description','quantity','price'] loop
   if jsonb_typeof(row_value->field) is distinct from 'string' or char_length(row_value->>field)>
    (case field when 'description' then 160 when 'quantity' then 10 else 12 end)
   then raise exception 'Invalid line text' using errcode='22023';end if;
  end loop;
 end loop;
end $$;
revoke all on function private.jobin_quote_draft_validate(jsonb) from public,anon,authenticated,service_role;

create function private.jobin_quote_draft_read(target uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.jobin_quote_draft_actor(); answer jsonb;
begin
 select jsonb_build_object('id',d.id,'revision',d.revision,'draft',d.draft) into answer
 from private.jobin_quote_drafts d where d.id=target and d.owner_id=actor;
 return answer;
end $$;
revoke all on function private.jobin_quote_draft_read(uuid) from public,anon,authenticated,service_role;
grant execute on function private.jobin_quote_draft_read(uuid) to authenticated;

create function private.jobin_quote_draft_save(op uuid, target uuid, expected bigint, payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.jobin_quote_draft_actor(); cmd jsonb; prior private.jobin_quote_draft_operations%rowtype; saved private.jobin_quote_drafts%rowtype; answer jsonb;
begin
 if op is null or op='00000000-0000-0000-0000-000000000000'::uuid
 or (target is null and expected is not null)
 or (target is not null and (expected is null or expected<1 or expected>=9007199254740991))
 then raise exception 'Invalid operation' using errcode='22023';end if;
 perform private.jobin_quote_draft_validate(payload);
 cmd:=jsonb_build_object('id',target,'expected',expected,'draft',payload);
 -- Transaction lock serializes repeated operations for this account; no client owner parameter.
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 select * into prior from private.jobin_quote_draft_operations o where o.owner_id=actor and o.operation_id=op;
 if found then
  if prior.command<>cmd then raise exception 'Operation reused with different payload' using errcode='22023';end if;
  return prior.result;
 end if;
 if target is null then
  insert into private.jobin_quote_drafts(owner_id,draft) values(actor,payload) returning * into saved;
 else
  select * into saved from private.jobin_quote_drafts d where d.id=target and d.owner_id=actor for update;
  if not found then raise exception 'Draft unavailable' using errcode='42501';end if;
  if saved.revision<>expected then raise exception 'Draft revision conflict' using errcode='40001';end if;
  update private.jobin_quote_drafts d set draft=payload,revision=revision+1,updated_at=now()
   where d.id=target and d.owner_id=actor returning * into saved;
 end if;
 answer:=jsonb_build_object('id',saved.id,'revision',saved.revision,'draft',saved.draft);
 insert into private.jobin_quote_draft_operations(owner_id,operation_id,command,result) values(actor,op,cmd,answer);
 return answer;
end $$;
revoke all on function private.jobin_quote_draft_save(uuid,uuid,bigint,jsonb) from public,anon,authenticated,service_role;
grant execute on function private.jobin_quote_draft_save(uuid,uuid,bigint,jsonb) to authenticated;

-- List only metadata, bounded by page size, stable keyset pagination.
create function private.jobin_quote_draft_list(after_id uuid, page_size integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.jobin_quote_draft_actor();
begin
 if page_size is null or page_size<1 or page_size>50 then raise exception 'Invalid page size' using errcode='22023';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',q.id,'revision',q.revision,'updatedAt',q.updated_at) order by q.id)
 from (select d.id,d.revision,d.updated_at from private.jobin_quote_drafts d
 where d.owner_id=actor and (after_id is null or d.id>after_id) order by d.id limit page_size) q),'[]'::jsonb);
end $$;
revoke all on function private.jobin_quote_draft_list(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function private.jobin_quote_draft_list(uuid,integer) to authenticated;

-- Public wrappers use the caller's rights; privileged operations remain in private.
create function public.jobin_quote_draft_read(target uuid) returns jsonb
language sql security invoker set search_path='' as $$
 select private.jobin_quote_draft_read(target);
$$;
create function public.jobin_quote_draft_save(op uuid,target uuid,expected bigint,payload jsonb) returns jsonb
language sql security invoker set search_path='' as $$
 select private.jobin_quote_draft_save(op,target,expected,payload);
$$;
create function public.jobin_quote_draft_list(after_id uuid default null,page_size integer default 20) returns jsonb
language sql security invoker set search_path='' as $$
 select private.jobin_quote_draft_list(after_id,page_size);
$$;
revoke all on function public.jobin_quote_draft_read(uuid),public.jobin_quote_draft_save(uuid,uuid,bigint,jsonb),public.jobin_quote_draft_list(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.jobin_quote_draft_read(uuid),public.jobin_quote_draft_save(uuid,uuid,bigint,jsonb),public.jobin_quote_draft_list(uuid,integer) to authenticated;
