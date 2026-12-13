-- JQ-F02 candidate, not a hosted migration. Requires JQ-F01 private actor.
-- Private configuration, not published offers. No delegation or automated execution.
create table private.jobin_quote_library_items(
 owner_id uuid not null references public.profiles(id) on delete cascade,
 kind text not null check(kind in ('settings','module','template')),
 item_key text not null,
 revision bigint not null check(revision between 1 and 9007199254740991),
 value jsonb not null,
 deleted boolean not null default false,
 last_operation uuid not null,
 primary key(owner_id,kind,item_key)
);
alter table private.jobin_quote_library_items enable row level security;
revoke all on private.jobin_quote_library_items from public,anon,authenticated,service_role;

create function private.jobin_quote_library_text(v jsonb,limit_chars integer,nonempty boolean default false) returns boolean
language sql immutable set search_path='' as $fn$
 select coalesce(jsonb_typeof(v)='string' and char_length(v#>>'{}')<=limit_chars
 and (not nonempty or length(btrim(v#>>'{}'))>0),false);
$fn$;
revoke all on function private.jobin_quote_library_text(jsonb,integer,boolean) from public,anon,authenticated,service_role;
create function private.jobin_quote_library_id(v jsonb) returns boolean
language plpgsql immutable set search_path='' as $fn$
declare n numeric;
begin
 if jsonb_typeof(v) is distinct from 'number' then return false;end if;
 n:=(v#>>'{}')::numeric;
 return n>=1 and n<=9007199254740991 and trunc(n)=n;
end $fn$;
revoke all on function private.jobin_quote_library_id(jsonb) from public,anon,authenticated,service_role;

create function private.jobin_quote_library_validate(k text, item text, v jsonb) returns void
language plpgsql immutable set search_path='' as $fn$
declare entry jsonb; field jsonb; pair record; ids numeric[]:='{}'; used_fields text[]:='{}'; n numeric;
 allowed text[]:=array['description','price','quantity','duration','materials','conditions','warranty','recurrence','rights','deliverables','internal'];
begin
 if k is null or item is null or jsonb_typeof(v) is distinct from 'object' or octet_length(v::text)>262144 then
  raise exception 'Invalid library item' using errcode='22023';end if;
 if k='settings' then
  if item<>'settings' or not(v ?& array['enabled','rules']) or v-array['enabled','rules','moduleOrder']<>'{}'::jsonb
   or jsonb_typeof(v->'enabled') is distinct from 'boolean' or not private.jobin_quote_library_text(v->'rules',1000)
   then raise exception 'Invalid settings' using errcode='22023';end if;
  if v ? 'moduleOrder' then
   if jsonb_typeof(v->'moduleOrder') is distinct from 'array' then raise exception 'Invalid order' using errcode='22023';end if;
   if jsonb_array_length(v->'moduleOrder')>32 then raise exception 'Order limit' using errcode='22023';end if;
   for field in select value from jsonb_array_elements(v->'moduleOrder') loop
    if not private.jobin_quote_library_id(field) then raise exception 'Invalid order ID' using errcode='22023';end if;
    n:=(field#>>'{}')::numeric;
    if n=any(ids) then raise exception 'Duplicate order ID' using errcode='22023';end if;
    ids:=array_append(ids,n);
   end loop;
  end if;
 elsif k='template' then
  if not(v ?& array['id','name','items','warranty','conditions']) or v-array['id','name','items','warranty','conditions']<>'{}'::jsonb
   or not private.jobin_quote_library_text(v->'id',80,true) or v->>'id'<>item
   or not private.jobin_quote_library_text(v->'name',64,true)
   or jsonb_typeof(v->'warranty') is distinct from 'boolean' or jsonb_typeof(v->'conditions') is distinct from 'boolean'
   or jsonb_typeof(v->'items') is distinct from 'array' then raise exception 'Invalid template' using errcode='22023';end if;
  if jsonb_array_length(v->'items') not between 1 and 50 then raise exception 'Invalid template count' using errcode='22023';end if;
  for entry in select value from jsonb_array_elements(v->'items') loop
   if jsonb_typeof(entry) is distinct from 'object' or not(entry ?& array['label','unit','showPrice'])
    or entry-array['label','unit','showPrice']<>'{}'::jsonb
    or not private.jobin_quote_library_text(entry->'label',160,true)
    or jsonb_typeof(entry->'unit') is distinct from 'string'
    or entry->>'unit' not in ('unidad','hora','servicio','metro','m²','kg','lote','sesión','consulta','proyecto','evento','paquete','mes','día','viaje','km')
    or jsonb_typeof(entry->'showPrice') is distinct from 'boolean' then raise exception 'Invalid template line' using errcode='22023';end if;
  end loop;
 elsif k='module' then
  if not(v ?& array['id','name','fields','archived','entries']) or v-array['id','name','fields','archived','entries','templateKey']<>'{}'::jsonb
   or not private.jobin_quote_library_id(v->'id') or (v->>'id')::numeric::bigint::text<>item
   or not private.jobin_quote_library_text(v->'name',48,true)
   or jsonb_typeof(v->'archived') is distinct from 'boolean'
   or jsonb_typeof(v->'fields') is distinct from 'array' or jsonb_typeof(v->'entries') is distinct from 'array'
   or (v ? 'templateKey' and (jsonb_typeof(v->'templateKey') is distinct from 'string' or v->>'templateKey' not in ('diagnostics','repairs','materials','equipment','labor','warranty','consults','services','projects','fees','conditions','creative','events','rights','sessions','packages','plans','trips')))
   then raise exception 'Invalid module' using errcode='22023';end if;
  if jsonb_array_length(v->'fields')>11 or jsonb_array_length(v->'entries')>40 then raise exception 'Module limit' using errcode='22023';end if;
  for field in select value from jsonb_array_elements(v->'fields') loop
   if jsonb_typeof(field) is distinct from 'string' or not((field#>>'{}')=any(allowed)) or (field#>>'{}')=any(used_fields)
    then raise exception 'Invalid field' using errcode='22023';end if;
   used_fields:=array_append(used_fields,field#>>'{}');
  end loop;
  for entry in select value from jsonb_array_elements(v->'entries') loop
   if jsonb_typeof(entry) is distinct from 'object' or not(entry ?& array['id','name','values','mode','currency','visibility','humanReview','showQuotePrice','showPublicPrice'])
    or entry-array['id','name','values','mode','currency','visibility','humanReview','showQuotePrice','showPublicPrice']<>'{}'::jsonb
    or not private.jobin_quote_library_id(entry->'id') or not private.jobin_quote_library_text(entry->'name',100,true)
    or jsonb_typeof(entry->'values') is distinct from 'object'
    or jsonb_typeof(entry->'mode') is distinct from 'string' or entry->>'mode' not in ('fixed','hour','session','project','event','package','recurring','free','custom','commission')
    or jsonb_typeof(entry->'currency') is distinct from 'string' or entry->>'currency' not in ('USD','ARS','EUR','MXN','PEN','BRL')
    or jsonb_typeof(entry->'visibility') is distinct from 'string' or entry->>'visibility' not in ('private','conditional','public')
    or jsonb_typeof(entry->'humanReview') is distinct from 'boolean' or jsonb_typeof(entry->'showQuotePrice') is distinct from 'boolean' or jsonb_typeof(entry->'showPublicPrice') is distinct from 'boolean'
    then raise exception 'Invalid catalog entry' using errcode='22023';end if;
   n:=(entry->>'id')::numeric;
   if n=any(ids) then raise exception 'Duplicate entry' using errcode='22023';end if;ids:=array_append(ids,n);
   for pair in select key,value from jsonb_each(entry->'values') loop
    if not(pair.key=any(allowed)) or not private.jobin_quote_library_text(pair.value,(case when pair.key='price' then 12 else 500 end))
    then raise exception 'Invalid catalog value' using errcode='22023';end if;
   end loop;
  end loop;
 else raise exception 'Invalid kind' using errcode='22023';
 end if;
end $fn$;
revoke all on function private.jobin_quote_library_validate(text,text,jsonb) from public,anon,authenticated,service_role;

create function private.jobin_quote_library_read(k text,item text) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=private.jobin_quote_draft_actor(); answer jsonb;
begin
 select jsonb_build_object('revision',i.revision,'value',i.value) into answer
 from private.jobin_quote_library_items i where i.owner_id=actor and i.kind=k and i.item_key=item and not i.deleted;
 return answer;
end $fn$;
create function private.jobin_quote_library_save(k text,item text,expected bigint,op uuid,payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=private.jobin_quote_draft_actor(); saved private.jobin_quote_library_items%rowtype;
begin
 if expected is null or expected<0 or expected>=9007199254740991 or op is null or op='00000000-0000-0000-0000-000000000000'::uuid
 then raise exception 'Invalid library write' using errcode='22023';end if;
 perform private.jobin_quote_library_validate(k,item,payload);
 perform pg_advisory_xact_lock(hashtextextended('jobin_quote_library:'||actor::text,0));
 perform private.jobin_quote_draft_actor();
 select * into saved from private.jobin_quote_library_items i where i.owner_id=actor and i.kind=k and i.item_key=item for update;
 if found then
  if saved.deleted then raise exception 'Library item unavailable' using errcode='42501';end if;
  if saved.last_operation=op then
   if saved.revision<>expected+1 or saved.value<>payload then raise exception 'Operation reused' using errcode='22023';end if;
   return jsonb_build_object('revision',saved.revision,'value',saved.value);
  end if;
  if saved.revision<>expected then raise exception 'Library revision conflict' using errcode='40001';end if;
  -- No deletion/recreation API yet. Module edits use optimistic revision and an explicit full module.
  update private.jobin_quote_library_items i set value=payload,revision=i.revision+1,last_operation=op
   where i.owner_id=actor and i.kind=k and i.item_key=item returning * into saved;
 else
  if expected<>0 then raise exception 'Library item unavailable' using errcode='40001';end if;
  if (k='module' and (select count(*) from private.jobin_quote_library_items i where i.owner_id=actor and i.kind=k and not i.deleted)>=32)
   or (k='template' and (select count(*) from private.jobin_quote_library_items i where i.owner_id=actor and i.kind=k and not i.deleted)>=24)
   then raise exception 'Library capacity' using errcode='22023';end if;
  insert into private.jobin_quote_library_items(owner_id,kind,item_key,revision,value,last_operation)
   values(actor,k,item,1,payload,op) returning * into saved;
 end if;
 return jsonb_build_object('revision',saved.revision,'value',saved.value);
end $fn$;
create function private.jobin_quote_library_list(k text,after_key text,page_size integer) returns jsonb
language plpgsql security definer set search_path='' as $fn$
declare actor uuid:=private.jobin_quote_draft_actor();
begin
 if k is null or k not in ('module','template') or page_size is null or page_size not between 1 and 32
 then raise exception 'Invalid list' using errcode='22023';end if;
 return coalesce((select jsonb_agg(q.summary order by q.item_key collate "C") from
 (select i.item_key,case when k='module' then (i.value-'entries')||jsonb_build_object('entryCount',jsonb_array_length(i.value->'entries'),'revision',i.revision)
 else jsonb_build_object('id',i.value->'id','name',i.value->'name') end as summary
 from private.jobin_quote_library_items i where i.owner_id=actor and i.kind=k and not i.deleted
 and (after_key is null or i.item_key collate "C">after_key collate "C") order by i.item_key collate "C" limit page_size) q),'[]'::jsonb);
end $fn$;
revoke all on function private.jobin_quote_library_read(text,text),private.jobin_quote_library_save(text,text,bigint,uuid,jsonb),private.jobin_quote_library_list(text,text,integer) from public,anon,authenticated,service_role;
grant execute on function private.jobin_quote_library_read(text,text),private.jobin_quote_library_save(text,text,bigint,uuid,jsonb),private.jobin_quote_library_list(text,text,integer) to authenticated;
create function public.jobin_quote_library_read(k text,item text) returns jsonb
language sql security invoker set search_path='' as $fn$ select private.jobin_quote_library_read(k,item); $fn$;
create function public.jobin_quote_library_save(k text,item text,expected bigint,op uuid,payload jsonb) returns jsonb
language sql security invoker set search_path='' as $fn$ select private.jobin_quote_library_save(k,item,expected,op,payload); $fn$;
create function public.jobin_quote_library_list(k text,after_key text,page_size integer) returns jsonb
language sql security invoker set search_path='' as $fn$ select private.jobin_quote_library_list(k,after_key,page_size); $fn$;
revoke all on function public.jobin_quote_library_read(text,text),public.jobin_quote_library_save(text,text,bigint,uuid,jsonb),public.jobin_quote_library_list(text,text,integer) from public,anon,authenticated,service_role;
grant execute on function public.jobin_quote_library_read(text,text),public.jobin_quote_library_save(text,text,bigint,uuid,jsonb),public.jobin_quote_library_list(text,text,integer) to authenticated;

-- Only empty modules or private template snapshots; no catalog references exist yet.
-- Future references require an authoritative server check before this RPC is enabled.
-- Tombstones contain no private payload and prevent reuse of a deleted stable ID.
create function private.jobin_quote_library_remove(k text,item text,expected bigint,op uuid) returns boolean
language plpgsql security definer set search_path='' as $remove$
declare actor uuid:=private.jobin_quote_draft_actor(); saved private.jobin_quote_library_items%rowtype;
begin
 if k is null or k not in ('module','template') or item is null or expected is null or expected<1 or expected>=9007199254740991
 or op is null or op='00000000-0000-0000-0000-000000000000'::uuid then raise exception 'Invalid library delete' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_quote_library:'||actor::text,0));
 perform private.jobin_quote_draft_actor();
 select * into saved from private.jobin_quote_library_items i where i.owner_id=actor and i.kind=k and i.item_key=item for update;
 if not found then return false;end if;
 if saved.deleted then return saved.last_operation=op and saved.revision=expected+1;end if;
 if saved.revision<>expected then raise exception 'Library revision conflict' using errcode='40001';end if;
 if saved.last_operation=op then raise exception 'Operation reused' using errcode='22023';end if;
 if k='module' and jsonb_array_length(saved.value->'entries')<>0 then raise exception 'Archive nonempty module' using errcode='22023';end if;
 update private.jobin_quote_library_items i set deleted=true,value='{}'::jsonb,revision=i.revision+1,last_operation=op
 where i.owner_id=actor and i.kind=k and i.item_key=item;
 return true;
end $remove$;
revoke all on function private.jobin_quote_library_remove(text,text,bigint,uuid) from public,anon,authenticated,service_role;
grant execute on function private.jobin_quote_library_remove(text,text,bigint,uuid) to authenticated;
create function public.jobin_quote_library_remove(k text,item text,expected bigint,op uuid) returns boolean
language sql security invoker set search_path='' as $remove$ select private.jobin_quote_library_remove(k,item,expected,op); $remove$;
revoke all on function public.jobin_quote_library_remove(text,text,bigint,uuid) from public,anon,authenticated,service_role;
grant execute on function public.jobin_quote_library_remove(text,text,bigint,uuid) to authenticated;
