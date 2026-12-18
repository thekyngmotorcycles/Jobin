-- JCLIENTS-01 candidate. Not an automatic migration. Requires the existing JQuote
-- storage + rollout contract. Independent allowlist, initially empty. No hosted execution.
create table private.jobin_clients_pilot(
 owner_id uuid primary key references public.profiles(id) on delete cascade
);
create table private.jobin_clients(
 id uuid primary key, owner_id uuid not null references public.profiles(id) on delete cascade,
 name text not null check(char_length(btrim(name)) between 1 and 120),
 contact text not null default '' check(char_length(contact)<=160),
 state text not null check(state in ('prospect','client','archived')),
 peer_id uuid references public.profiles(id) on delete set null,
 revision bigint not null default 1 check(revision between 1 and 9007199254740991),
 created_at timestamptz not null default now(),
 unique(owner_id,id),unique(owner_id,peer_id),check(peer_id is distinct from owner_id)
);
create unique index jobin_clients_contact_unique on private.jobin_clients(owner_id,lower(btrim(contact))) where btrim(contact)<>'';
create index jobin_clients_list_idx on private.jobin_clients(owner_id,id);
create table private.jobin_client_tasks(
 id uuid primary key,owner_id uuid not null,client_id uuid not null,
 title text not null check(char_length(btrim(title)) between 1 and 160),
 due_day date, completed boolean not null default false,
 revision bigint not null default 1 check(revision between 1 and 9007199254740991),
 foreign key(owner_id,client_id) references private.jobin_clients(owner_id,id) on delete cascade
);
create index jobin_client_tasks_list_idx on private.jobin_client_tasks(owner_id,client_id,id);
create index jobin_client_tasks_agenda_idx on private.jobin_client_tasks(owner_id,due_day,id) where not completed;
create table private.jobin_client_cases(
 owner_id uuid not null,client_id uuid not null,case_id uuid not null references private.jobin_service_cases(id) on delete cascade,
 primary key(owner_id,case_id),
 foreign key(owner_id,client_id) references private.jobin_clients(owner_id,id) on delete cascade
);
create index jobin_client_cases_list_idx on private.jobin_client_cases(owner_id,client_id,case_id);
-- Audit/receipts contain only identifiers, action, revision and time, no copies of PII or chats.
create table private.jobin_client_events(
 id uuid primary key default gen_random_uuid(),owner_id uuid not null,client_id uuid not null,
 action text not null,created_at timestamptz not null default now(),
 foreign key(owner_id,client_id) references private.jobin_clients(owner_id,id) on delete cascade
);
create index jobin_client_events_idx on private.jobin_client_events(owner_id,client_id,created_at desc,id desc);
create table private.jobin_client_operations(
 owner_id uuid not null references public.profiles(id) on delete cascade,
 op uuid not null,action text not null,target uuid not null,client_id uuid not null,
 expected bigint,payload_digest bytea not null,result jsonb not null,
 primary key(owner_id,op)
);
alter table private.jobin_clients_pilot enable row level security;
alter table private.jobin_clients enable row level security;
alter table private.jobin_client_tasks enable row level security;
alter table private.jobin_client_cases enable row level security;
alter table private.jobin_client_events enable row level security;
alter table private.jobin_client_operations enable row level security;
revoke all on private.jobin_clients_pilot,private.jobin_clients,private.jobin_client_tasks,private.jobin_client_cases,
 private.jobin_client_events,private.jobin_client_operations from public,anon,authenticated,service_role;

-- The JQuote actor also checks its own rollout; do not use it for independent CRM access.
-- Owner-only until an actual delegated company permission exists.
create function private.jobin_clients_actor() returns uuid
language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid(); sid text:=auth.jwt()->>'session_id';
begin
 if actor is null or sid is null or sid!~'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
 then raise exception 'Clients unavailable' using errcode='42501';end if;
 if not exists(select 1 from auth.sessions s where s.id=sid::uuid and s.user_id=actor and (s.not_after is null or s.not_after>now()))
 or not private.jobin_service_provider_eligible(actor)
 or not exists(select 1 from private.jobin_clients_pilot p where p.owner_id=actor)
 then raise exception 'Clients unavailable' using errcode='42501';end if;
 return actor;
end $$;
create function private.jobin_clients_available() returns boolean
language plpgsql stable security definer set search_path='' as $$
begin perform private.jobin_clients_actor();return true;
exception when insufficient_privilege then return false;end $$;
create function private.jobin_clients_summary(c private.jobin_clients) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('id',c.id,'name',c.name,'state',c.state,'revision',c.revision);
$$;
create function private.jobin_clients_task_json(t private.jobin_client_tasks) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('id',t.id,'clientId',t.client_id,'title',t.title,'dueDay',t.due_day,'completed',t.completed,'revision',t.revision);
$$;

-- Separate bounded projections. Only detail includes the manually stored contact.
-- No client-supplied owner/scope. Cursor must refer to a visible record for date-sorted views.
create function private.jobin_clients_read(query_name text,target uuid,after_id uuid,page_size integer,search_text text,status_filter text,from_day date,to_day date) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=private.jobin_clients_actor(); answer jsonb; items jsonb; pivot_day date; pivot_time timestamptz;
begin
 if query_name is null or page_size is null or page_size not between 1 and 25
 or search_text is null or char_length(search_text)>120 or status_filter is null then
 raise exception 'Invalid client query' using errcode='22023';end if;
 if query_name='list' then
  if status_filter not in ('all','prospect','client','archived') then raise exception 'Invalid filter' using errcode='22023';end if;
  select coalesce(jsonb_agg(q.value order by q.id),'[]'::jsonb) into items from (
   select c.id,private.jobin_clients_summary(c) value from private.jobin_clients c
   where c.owner_id=actor and (after_id is null or c.id>after_id)
   and (case when status_filter='all' then c.state<>'archived' else c.state=status_filter end)
   and (btrim(search_text)='' or strpos(lower(c.name),lower(btrim(search_text)))>0
        or strpos(lower(c.contact),lower(btrim(search_text)))>0)
   order by c.id limit page_size) q;
 elsif query_name='detail' then
  select private.jobin_clients_summary(c)||jsonb_build_object('contact',c.contact,'createdAt',c.created_at,
    'source',case when c.peer_id is null then 'manual' else 'service_case' end) into answer
  from private.jobin_clients c where c.owner_id=actor and c.id=target;
  return answer;
 elsif query_name in ('tasks','history','cases') then
  if not exists(select 1 from private.jobin_clients c where c.owner_id=actor and c.id=target)
  then raise exception 'Client unavailable' using errcode='42501';end if;
  if query_name='tasks' then
   select coalesce(jsonb_agg(q.value order by q.id),'[]'::jsonb) into items from (
    select t.id,private.jobin_clients_task_json(t) value from private.jobin_client_tasks t
    where t.owner_id=actor and t.client_id=target and (after_id is null or t.id>after_id)
    order by t.id limit page_size) q;
  elsif query_name='history' then
   if after_id is not null then
    select e.created_at into pivot_time from private.jobin_client_events e where e.owner_id=actor and e.client_id=target and e.id=after_id;
    if not found then raise exception 'Invalid cursor' using errcode='22023';end if;
   end if;
   select coalesce(jsonb_agg(q.value order by q.created_at desc,q.id desc),'[]'::jsonb) into items from (
    select e.id,e.created_at,jsonb_build_object('id',e.id,'action',e.action,'createdAt',e.created_at) value
    from private.jobin_client_events e where e.owner_id=actor and e.client_id=target
    and (after_id is null or (e.created_at,e.id)<(pivot_time,after_id))
    order by e.created_at desc,e.id desc limit page_size) q;
  else
   -- A pause or block immediately hides linked cases; source remains JQuote.
   if not private.jobin_jquote_available() then raise exception 'Quote access unavailable' using errcode='42501';end if;
   select coalesce(jsonb_agg(q.value order by q.id),'[]'::jsonb) into items from (
    select x.id,jsonb_build_object('id',x.id,'kind',x.request->>'kind','status',x.status,'updatedAt',x.updated_at) value
    from private.jobin_client_cases l join private.jobin_service_cases x on x.id=l.case_id
    where l.owner_id=actor and l.client_id=target and x.recipient_id=actor
    and private.jobin_service_case_pair_ok(x.requester_id,x.recipient_id)
    and (after_id is null or x.id>after_id) order by x.id limit page_size) q;
  end if;
 elsif query_name='agenda' then
  if status_filter not in ('dated','undated') or from_day is null or to_day is null or to_day<from_day or to_day-from_day>30
  then raise exception 'Invalid agenda window' using errcode='22023';end if;
  if after_id is not null then
   select coalesce(t.due_day,'infinity'::date) into pivot_day from private.jobin_client_tasks t
   join private.jobin_clients c on (c.owner_id,c.id)=(t.owner_id,t.client_id)
   where t.owner_id=actor and t.id=after_id and c.state<>'archived';
   if not found then raise exception 'Invalid cursor' using errcode='22023';end if;
  end if;
  select coalesce(jsonb_agg(q.value order by q.sort_day,q.id),'[]'::jsonb) into items from (
   select t.id,coalesce(t.due_day,'infinity'::date) sort_day,
    private.jobin_clients_task_json(t)||jsonb_build_object('clientName',c.name) value
   from private.jobin_client_tasks t join private.jobin_clients c on (c.owner_id,c.id)=(t.owner_id,t.client_id)
   where t.owner_id=actor and c.state<>'archived' and not t.completed
   and (case when status_filter='undated' then t.due_day is null else t.due_day between from_day and to_day end)
   and (after_id is null or (coalesce(t.due_day,'infinity'::date),t.id)>(pivot_day,after_id))
   order by coalesce(t.due_day,'infinity'::date),t.id limit page_size) q;
 else raise exception 'Invalid client query' using errcode='22023';
 end if;
 return jsonb_build_object('items',items,'nextCursor',case when jsonb_array_length(items)=page_size then items->(page_size-1)->>'id' else null end);
end $$;

-- One receipt per operation. Replays do not reapply changes or return PII.
-- All writes are serialized per owner and checked again after the lock.
create function private.jobin_clients_write(action_name text,operation_id uuid,p_target uuid,p_client uuid,p_expected bigint,payload jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare actor uuid:=private.jobin_clients_actor(); c private.jobin_clients%rowtype; t private.jobin_client_tasks%rowtype;
 prior private.jobin_client_operations%rowtype; peer uuid; answer jsonb; name_value text; contact_value text; state_value text; day_value date; rev bigint;
begin
 if action_name is null or action_name not in ('create','update','delete','task_create','task_update','case_link')
 or operation_id is null or p_target is null or p_client is null
 or operation_id='00000000-0000-0000-0000-000000000000'::uuid
 or p_target='00000000-0000-0000-0000-000000000000'::uuid
 or jsonb_typeof(payload) is distinct from 'object' or octet_length(payload::text)>4096
 then raise exception 'Invalid operation' using errcode='22023';end if;
 if (action_name in ('create','task_create') and p_expected is not null)
 or (action_name not in ('create','task_create') and (p_expected is null or p_expected<1 or p_expected>=9007199254740991))
 or (action_name in ('create','update','delete') and p_target<>p_client)
 then raise exception 'Invalid revision' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_clients:'||actor::text,0));
 perform private.jobin_clients_actor();
 select * into prior from private.jobin_client_operations o where o.owner_id=actor and o.op=operation_id;
 if found then
  if prior.action<>action_name or prior.target<>p_target or prior.client_id<>p_client or prior.expected is distinct from p_expected or prior.payload_digest<>sha256(convert_to(payload::text,'UTF8'))
  then raise exception 'Operation reused' using errcode='22023';end if;
  if action_name<>'delete' and not exists(select 1 from private.jobin_clients x where x.owner_id=actor and x.id=p_client)
  then raise exception 'Client unavailable' using errcode='42501';end if;
  return prior.result;
 end if;
 if action_name<>'create' then
  select * into c from private.jobin_clients x where x.owner_id=actor and x.id=p_client for update;
  if not found then raise exception 'Client unavailable' using errcode='42501';end if;
 end if;
 if action_name in ('create','update') then
  if not(payload ?& array['name','contact','state']) or payload-array['name','contact','state']<>'{}'::jsonb
  or jsonb_typeof(payload->'name') is distinct from 'string' or jsonb_typeof(payload->'contact') is distinct from 'string'
  or jsonb_typeof(payload->'state') is distinct from 'string' then raise exception 'Invalid client' using errcode='22023';end if;
  name_value:=btrim(payload->>'name');contact_value:=btrim(payload->>'contact');state_value:=payload->>'state';
  if char_length(name_value) not between 1 and 120 or char_length(contact_value)>160 or state_value not in ('prospect','client','archived')
  or (action_name='create' and state_value='archived') then raise exception 'Invalid client fields' using errcode='22023';end if;
  if action_name='create' then
   -- An explicit deletion cannot be undone by replaying the old creation.
   if exists(select 1 from private.jobin_client_operations o where o.owner_id=actor and o.client_id=p_target and o.action='delete')
   then raise exception 'Client unavailable' using errcode='42501';end if;
   insert into private.jobin_clients(id,owner_id,name,contact,state) values(p_target,actor,name_value,contact_value,state_value) returning revision into rev;
  else
   if c.revision<>p_expected then raise exception 'Client changed' using errcode='40001';end if;
   update private.jobin_clients x set name=name_value,contact=contact_value,state=state_value,revision=x.revision+1
   where x.id=p_target and x.owner_id=actor returning revision into rev;
  end if;
 elsif action_name='delete' then
  if payload<>'{}'::jsonb or c.revision<>p_expected then raise exception 'Client changed' using errcode='40001';end if;
  -- Purge relation, tasks, links, audit and old receipts; do not delete original JQuote.
  delete from private.jobin_client_operations o where o.owner_id=actor and o.client_id=p_client;
  delete from private.jobin_clients x where x.owner_id=actor and x.id=p_target;
  rev:=p_expected+1;
 elsif action_name='case_link' then
  if payload<>'{}'::jsonb or c.state='archived' or c.revision<>p_expected then raise exception 'Client changed' using errcode='40001';end if;
  if not private.jobin_jquote_available() then raise exception 'Quote access unavailable' using errcode='42501';end if;
  select x.requester_id into peer from private.jobin_service_cases x where x.id=p_target and x.recipient_id=actor
  and private.jobin_service_case_pair_ok(x.requester_id,x.recipient_id);
  if not found or (c.peer_id is not null and c.peer_id<>peer) then raise exception 'Case unavailable' using errcode='42501';end if;
  insert into private.jobin_client_cases(owner_id,client_id,case_id) values(actor,p_client,p_target);
  update private.jobin_clients x set peer_id=peer,revision=x.revision+1 where x.owner_id=actor and x.id=p_client returning revision into rev;
 else
  if c.state='archived' or not(payload ?& array['title','dueDay','completed']) or payload-array['title','dueDay','completed']<>'{}'::jsonb
  or jsonb_typeof(payload->'title') is distinct from 'string' or char_length(btrim(payload->>'title')) not between 1 and 160
  or jsonb_typeof(payload->'completed') is distinct from 'boolean' then raise exception 'Invalid task' using errcode='22023';end if;
  if jsonb_typeof(payload->'dueDay')='null' then day_value:=null;
  elsif jsonb_typeof(payload->'dueDay')='string' and payload->>'dueDay'~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then day_value:=(payload->>'dueDay')::date;
  else raise exception 'Invalid date' using errcode='22023';end if;
  if action_name='task_create' then
   insert into private.jobin_client_tasks(id,owner_id,client_id,title,due_day,completed)
   values(p_target,actor,p_client,btrim(payload->>'title'),day_value,(payload->>'completed')::boolean) returning revision into rev;
  else
   select * into t from private.jobin_client_tasks x where x.id=p_target and x.owner_id=actor and x.client_id=p_client for update;
   if not found then raise exception 'Task unavailable' using errcode='42501';end if;
   if t.revision<>p_expected then raise exception 'Task changed' using errcode='40001';end if;
   update private.jobin_client_tasks x set title=btrim(payload->>'title'),due_day=day_value,completed=(payload->>'completed')::boolean,revision=x.revision+1
   where x.id=p_target and x.owner_id=actor returning revision into rev;
  end if;
 end if;
 if action_name<>'delete' then insert into private.jobin_client_events(owner_id,client_id,action) values(actor,p_client,action_name);end if;
 answer:=jsonb_build_object('id',p_target,'revision',rev);
 insert into private.jobin_client_operations(owner_id,op,action,target,client_id,expected,payload_digest,result)
 values(actor,operation_id,action_name,p_target,p_client,p_expected,sha256(convert_to(payload::text,'UTF8')),answer);
 return answer;
end $$;
-- Public wrappers are invoker-only. Privileged functions live in the unexposed schema.
create function public.jobin_clients_available() returns boolean language sql stable security invoker set search_path='' as $$select private.jobin_clients_available()$$;
create function public.jobin_clients_read(query_name text,target uuid,after_id uuid,page_size integer,search_text text,status_filter text,from_day date,to_day date)
returns jsonb language sql stable security invoker set search_path='' as $$select private.jobin_clients_read($1,$2,$3,$4,$5,$6,$7,$8)$$;
create function public.jobin_clients_write(action_name text,operation_id uuid,target uuid,client_id uuid,expected bigint,payload jsonb)
returns jsonb language sql security invoker set search_path='' as $$select private.jobin_clients_write($1,$2,$3,$4,$5,$6)$$;
revoke all on function private.jobin_clients_actor(),private.jobin_clients_summary(private.jobin_clients),private.jobin_clients_task_json(private.jobin_client_tasks),
 private.jobin_clients_available(),private.jobin_clients_read(text,uuid,uuid,integer,text,text,date,date),private.jobin_clients_write(text,uuid,uuid,uuid,bigint,jsonb),
 public.jobin_clients_available(),public.jobin_clients_read(text,uuid,uuid,integer,text,text,date,date),public.jobin_clients_write(text,uuid,uuid,uuid,bigint,jsonb)
 from public,anon,authenticated,service_role;
grant execute on function private.jobin_clients_available(),private.jobin_clients_read(text,uuid,uuid,integer,text,text,date,date),
 private.jobin_clients_write(text,uuid,uuid,uuid,bigint,jsonb),public.jobin_clients_available(),
 public.jobin_clients_read(text,uuid,uuid,integer,text,text,date,date),public.jobin_clients_write(text,uuid,uuid,uuid,bigint,jsonb) to authenticated;
notify pgrst,'reload schema';
