-- JQ-F01 prototype only: loaded inside a rollback-only CI transaction.
-- Not a migration or a hosted API. No delegated company access, send, or acceptance.
create table private.jq_test_drafts(
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references public.profiles(id),
 revision bigint not null default 1 check(revision between 1 and 9007199254740991),
 draft jsonb not null,
 updated_at timestamptz not null default now()
);
create index jq_test_drafts_owner on private.jq_test_drafts(owner_id,id);
alter table private.jq_test_drafts enable row level security;
revoke all on private.jq_test_drafts from public,anon,authenticated;
create table private.jq_test_operations(
 owner_id uuid not null references public.profiles(id),
 operation_id uuid not null,
 command jsonb not null,
 result jsonb not null,
 primary key(owner_id,operation_id)
);
alter table private.jq_test_operations enable row level security;
revoke all on private.jq_test_operations from public,anon,authenticated;

create function private.jq_test_actor() returns uuid
language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
 if actor is null or not exists(select 1 from public.profiles p where p.id=actor and p.deactivated_at is null) then
  raise exception 'Inactive or missing account' using errcode='42501';
 end if;
 return actor;
end $$;
revoke all on function private.jq_test_actor() from public,anon,authenticated;

-- Reject unknown keys and malformed structure. Unfinished values are permitted in a private draft.
create function private.jq_test_validate(d jsonb) returns void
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
revoke all on function private.jq_test_validate(jsonb) from public,anon,authenticated;

create function private.jq_test_read(target uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.jq_test_actor(); answer jsonb;
begin
 select jsonb_build_object('id',d.id,'revision',d.revision,'draft',d.draft) into answer
 from private.jq_test_drafts d where d.id=target and d.owner_id=actor;
 return answer;
end $$;
revoke all on function private.jq_test_read(uuid) from public,anon,authenticated;
grant execute on function private.jq_test_read(uuid) to authenticated;

create function private.jq_test_save(op uuid, target uuid, expected bigint, payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.jq_test_actor(); cmd jsonb; prior private.jq_test_operations%rowtype; saved private.jq_test_drafts%rowtype; answer jsonb;
begin
 if op is null or op='00000000-0000-0000-0000-000000000000'::uuid
 or (target is null and expected is not null)
 or (target is not null and (expected is null or expected<1 or expected>=9007199254740991))
 then raise exception 'Invalid operation' using errcode='22023';end if;
 perform private.jq_test_validate(payload);
 cmd:=jsonb_build_object('id',target,'expected',expected,'draft',payload);
 -- Transaction lock serializes repeated operations for this account; no client owner parameter.
 perform pg_advisory_xact_lock(hashtextextended(actor::text,0));
 select * into prior from private.jq_test_operations o where o.owner_id=actor and o.operation_id=op;
 if found then
  if prior.command<>cmd then raise exception 'Operation reused with different payload' using errcode='22023';end if;
  return prior.result;
 end if;
 if target is null then
  insert into private.jq_test_drafts(owner_id,draft) values(actor,payload) returning * into saved;
 else
  select * into saved from private.jq_test_drafts d where d.id=target and d.owner_id=actor for update;
  if not found then raise exception 'Draft unavailable' using errcode='42501';end if;
  if saved.revision<>expected then raise exception 'Draft revision conflict' using errcode='40001';end if;
  update private.jq_test_drafts d set draft=payload,revision=revision+1,updated_at=now()
   where d.id=target and d.owner_id=actor returning * into saved;
 end if;
 answer:=jsonb_build_object('id',saved.id,'revision',saved.revision,'draft',saved.draft);
 insert into private.jq_test_operations(owner_id,operation_id,command,result) values(actor,op,cmd,answer);
 return answer;
end $$;
revoke all on function private.jq_test_save(uuid,uuid,bigint,jsonb) from public,anon,authenticated;
grant execute on function private.jq_test_save(uuid,uuid,bigint,jsonb) to authenticated;
