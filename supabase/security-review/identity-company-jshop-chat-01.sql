-- Candidate only, after identity-company-jshop-01.
-- Reuse the exact JShop conversation, message and spam tables. A commercial
-- thread belongs to the company, not a particular sales employee.
alter table public.jshop_conversations add constraint jshop_chat_seller_profile_fkey foreign key(seller_id) references public.profiles(id) on delete cascade;
alter table public.jshop_conversations drop constraint jshop_conversations_seller_id_fkey;
alter table public.jobeen_direct_messages
 add constraint direct_message_sender_profile_fkey foreign key(sender_id) references public.profiles(id) on delete cascade,
 add constraint direct_message_recipient_profile_fkey foreign key(recipient_id) references public.profiles(id) on delete cascade;
alter table public.jobeen_direct_messages drop constraint jobeen_direct_messages_sender_id_fkey,drop constraint jobeen_direct_messages_recipient_id_fkey;
alter table public.jobeen_jshop_spam add constraint jshop_spam_profile_fkey foreign key(owner_id) references public.profiles(id) on delete cascade;
alter table public.jobeen_jshop_spam drop constraint jobeen_jshop_spam_owner_id_fkey;

create table private.jobin_company_message_provenance(
 message_id uuid primary key references public.jobeen_direct_messages(id) on delete restrict,
 company_id uuid not null references public.companies(profile_id) on delete restrict,
 actor_id uuid not null references auth.users(id) on delete restrict
);
alter table private.jobin_company_message_provenance enable row level security;
revoke all on private.jobin_company_message_provenance from public,anon,authenticated,service_role;

-- Legacy reads and writes are limited to legacy identities. Company threads
-- use dedicated scoped RPCs, so old clients cannot confuse them with DMs.
create function private.jobin_jshop_legacy_thread(p_thread uuid) returns boolean
language sql stable security definer set search_path='' as $fn$
 select exists(select 1 from public.jshop_conversations c join public.profiles p on p.id=c.seller_id
 where c.id=p_thread and p.identity_kind='account')
$fn$;
revoke all on function private.jobin_jshop_legacy_thread(uuid) from public,anon,authenticated,service_role;
grant execute on function private.jobin_jshop_legacy_thread(uuid) to authenticated;
create policy jobin_jshop_legacy_thread_only on public.jshop_conversations as restrictive for all to authenticated
 using(private.jobin_feed_account_author(seller_id)) with check(private.jobin_feed_account_author(seller_id));
create policy jobin_jshop_legacy_messages_only on public.jobeen_direct_messages as restrictive for all to authenticated
 using(private.jobin_feed_account_author(sender_id) and private.jobin_feed_account_author(recipient_id)
 and (jshop_conversation_id is null or private.jobin_jshop_legacy_thread(jshop_conversation_id)))
 with check(private.jobin_feed_account_author(sender_id) and private.jobin_feed_account_author(recipient_id)
 and (jshop_conversation_id is null or private.jobin_jshop_legacy_thread(jshop_conversation_id)));
create policy jobin_jshop_legacy_spam_only on public.jobeen_jshop_spam as restrictive for all to authenticated
 using(private.jobin_jshop_legacy_thread(conversation_id)) with check(private.jobin_jshop_legacy_thread(conversation_id));

-- Buyers need a valid human session, but not a workspace membership or pilot.
-- Sellers must satisfy jshop.manage for the exact company on every operation.
create function private.jobin_jshop_human_actor() returns uuid
language plpgsql stable security definer set search_path='' as $fn$
declare a uuid:=auth.uid();sid text:=auth.jwt()->>'session_id';
begin
 if a is null or sid is null or sid!~'^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'
 then raise exception 'Conversation unavailable' using errcode='42501';end if;
 if not exists(select 1 from auth.sessions s where s.id=sid::uuid and s.user_id=a and (s.not_after is null or s.not_after>now()))
 or not exists(select 1 from public.profiles p where p.id=a and p.login_user_id=p.id and p.deactivated_at is null)
 then raise exception 'Conversation unavailable' using errcode='42501';end if;
 return a;
end $fn$;
revoke all on function private.jobin_jshop_human_actor() from public,anon,authenticated,service_role;
create function private.jobin_jshop_company_thread(p_company uuid,p_thread uuid,p_side text) returns public.jshop_conversations
language plpgsql stable security definer set search_path='' as $fn$
declare a uuid:=private.jobin_jshop_human_actor();c public.jshop_conversations;
begin
 if p_side is null or p_side not in ('buyer','seller') then raise exception 'Conversation unavailable' using errcode='42501';end if;
 if p_side='seller' then perform private.jobin_workspace_require(p_company,'jshop.manage');end if;
 select t.* into c from public.jshop_conversations t join public.profiles b on b.id=t.seller_id
 join public.profiles buyer on buyer.id=t.buyer_id
 where t.id=p_thread and t.seller_id=p_company and b.identity_kind='business' and b.deactivated_at is null
 and buyer.login_user_id=buyer.id and buyer.deactivated_at is null
 and (p_side='seller' or t.buyer_id=a) and not private.is_blocked(t.buyer_id,t.seller_id);
 if not found then raise exception 'Conversation unavailable' using errcode='42501';end if;
 return c;
end $fn$;
revoke all on function private.jobin_jshop_company_thread(uuid,uuid,text) from public,anon,authenticated,service_role;

create function private.jobin_company_jshop_open(p_company uuid,p_listing uuid) returns uuid
language plpgsql security definer set search_path='' as $fn$
declare a uuid:=private.jobin_jshop_human_actor();l public.jshop_listings;result uuid;
begin
 if p_company is null or p_listing is null then raise exception 'Conversation unavailable' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));
 select * into l from public.jshop_listings where id=p_listing and seller_id=p_company and status='published';
 if not found or not exists(select 1 from public.profiles p where p.id=p_company and p.identity_kind='business' and p.deactivated_at is null)
 or private.is_blocked(a,p_company)
 or exists(select 1 from private.jobin_workspace_members m where m.workspace_id=p_company and m.member_id=a and m.state='active')
 then raise exception 'Conversation unavailable' using errcode='42501';end if;
 select id into result from public.jshop_conversations where listing_id=p_listing and buyer_id=a and seller_id=p_company;
 if found then return result;end if;
 insert into public.jshop_conversations(listing_id,buyer_id,seller_id,listing_title,listing_price,listing_currency,listing_photo_path)
 values(l.id,a,p_company,l.title,l.price,l.currency,l.photo_paths[1]) returning id into result;
 return result;
end $fn$;

create function private.jobin_company_jshop_send(p_company uuid,p_thread uuid,p_side text,p_id uuid,p_body text) returns uuid
language plpgsql security definer set search_path='' as $fn$
declare a uuid:=private.jobin_jshop_human_actor();c public.jshop_conversations;src uuid;dst uuid;existing public.jobeen_direct_messages;
begin
 if p_company is null or p_id is null or coalesce(char_length(btrim(p_body)),0) not between 1 and 2000 then raise exception 'Invalid message' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));
 c:=private.jobin_jshop_company_thread(p_company,p_thread,p_side);
 src:=case when p_side='seller' then c.seller_id else c.buyer_id end;
 dst:=case when p_side='seller' then c.buyer_id else c.seller_id end;
 select * into existing from public.jobeen_direct_messages where id=p_id;
 if found then
 if existing.jshop_conversation_id=p_thread and existing.sender_id=src and existing.recipient_id=dst and existing.body=btrim(p_body)
 and exists(select 1 from private.jobin_company_message_provenance r where r.message_id=p_id and r.company_id=p_company and r.actor_id=a)
 then return p_id;end if;
 raise exception 'Message unavailable' using errcode='42501';
 end if;
 -- Existing notifications and spam classifier still execute for the actual
 -- company/buyer participants. Keep the human author private for audit.
 insert into public.jobeen_direct_messages(id,sender_id,recipient_id,body,jshop_conversation_id)
 values(p_id,src,dst,btrim(p_body),p_thread);
 insert into private.jobin_company_message_provenance(message_id,company_id,actor_id) values(p_id,p_company,a);
 return p_id;
end $fn$;
create function private.jobin_company_jshop_messages(p_company uuid,p_thread uuid,p_side text,p_before uuid,p_limit integer) returns jsonb
language plpgsql stable security definer set search_path='' as $fn$
declare c public.jshop_conversations:=private.jobin_jshop_company_thread(p_company,p_thread,p_side);
 cursor_time timestamptz;items jsonb;
begin
 if p_limit is null or p_limit not between 1 and 100 then raise exception 'Invalid page' using errcode='22023';end if;
 if p_before is not null then
 select created_at into cursor_time from public.jobeen_direct_messages where id=p_before and jshop_conversation_id=c.id
 and ((sender_id=c.buyer_id and recipient_id=c.seller_id) or (sender_id=c.seller_id and recipient_id=c.buyer_id));
 if not found then raise exception 'Message unavailable' using errcode='42501';end if;
 end if;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.created_at desc,q.id desc),'[]'::jsonb) into items from (
 select id,sender_id,recipient_id,body,created_at from public.jobeen_direct_messages
 where jshop_conversation_id=c.id and ((sender_id=c.buyer_id and recipient_id=c.seller_id) or (sender_id=c.seller_id and recipient_id=c.buyer_id))
 and (p_before is null or (created_at,id)<(cursor_time,p_before)) order by created_at desc,id desc limit p_limit) q;
 return jsonb_build_object('threadId',c.id,'companyId',c.seller_id,'items',items,'nextCursor',case when jsonb_array_length(items)=p_limit then items->(p_limit-1)->>'id' else null end);
end $fn$;
create function private.jobin_company_jshop_inbox(p_company uuid,p_side text,p_after uuid,p_limit integer) returns jsonb
language plpgsql stable security definer set search_path='' as $fn$
declare a uuid:=private.jobin_jshop_human_actor();items jsonb;viewer uuid;
begin
 if p_side is null or p_side not in ('buyer','seller') or p_limit is null or p_limit not between 1 and 100 then raise exception 'Invalid page' using errcode='22023';end if;
 if p_side='seller' then perform private.jobin_workspace_require(p_company,'jshop.manage');end if;
 viewer:=case when p_side='seller' then p_company else a end;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.id),'[]'::jsonb) into items from (
 select c.id,c.listing_id,c.buyer_id,c.seller_id,c.listing_title,c.listing_price,c.listing_currency,c.created_at,
 b.display_name as company_name,buyer.display_name as buyer_name,
 coalesce(s.is_spam,false) as is_spam,latest.body as last_message,latest.created_at as last_message_at
 from public.jshop_conversations c join public.profiles b on b.id=c.seller_id
 join public.profiles buyer on buyer.id=c.buyer_id
 left join public.jobeen_jshop_spam s on s.conversation_id=c.id and s.owner_id=viewer
 left join lateral (select m.body,m.created_at from public.jobeen_direct_messages m where m.jshop_conversation_id=c.id
 and ((m.sender_id=c.buyer_id and m.recipient_id=c.seller_id) or (m.sender_id=c.seller_id and m.recipient_id=c.buyer_id))
 order by m.created_at desc,m.id desc limit 1) latest on true
 where c.seller_id=p_company and b.identity_kind='business' and b.deactivated_at is null
 and buyer.login_user_id=buyer.id and buyer.deactivated_at is null
 and (p_side='seller' or c.buyer_id=a) and not private.is_blocked(c.buyer_id,c.seller_id)
 and (p_after is null or c.id>p_after) order by c.id limit p_limit) q;
 return jsonb_build_object('items',items,'nextCursor',case when jsonb_array_length(items)=p_limit then items->(p_limit-1)->>'id' else null end);
end $fn$;
create function private.jobin_company_jshop_spam(p_company uuid,p_thread uuid,p_side text,p_spam boolean) returns void
language plpgsql security definer set search_path='' as $fn$
declare c public.jshop_conversations;viewer uuid;
begin
 if p_company is null or p_spam is null then raise exception 'Conversation unavailable' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));
 c:=private.jobin_jshop_company_thread(p_company,p_thread,p_side);
 viewer:=case when p_side='seller' then c.seller_id else c.buyer_id end;
 insert into public.jobeen_jshop_spam(conversation_id,owner_id,is_spam) values(c.id,viewer,p_spam)
 on conflict(conversation_id,owner_id) do update set is_spam=excluded.is_spam,updated_at=now();
end $fn$;
create index jobin_company_jshop_thread_page on public.jshop_conversations(seller_id,id);
create index jobin_company_jshop_messages_page on public.jobeen_direct_messages(jshop_conversation_id,created_at desc,id desc) where jshop_conversation_id is not null;

create function public.jobin_company_jshop_open(p_company uuid,p_listing uuid) returns uuid language sql security invoker set search_path='' as $$select private.jobin_company_jshop_open($1,$2)$$;
create function public.jobin_company_jshop_send(p_company uuid,p_thread uuid,p_side text,p_id uuid,p_body text) returns uuid language sql security invoker set search_path='' as $$select private.jobin_company_jshop_send($1,$2,$3,$4,$5)$$;
create function public.jobin_company_jshop_messages(p_company uuid,p_thread uuid,p_side text,p_before uuid,p_limit integer) returns jsonb language sql stable security invoker set search_path='' as $$select private.jobin_company_jshop_messages($1,$2,$3,$4,$5)$$;
create function public.jobin_company_jshop_inbox(p_company uuid,p_side text,p_after uuid,p_limit integer) returns jsonb language sql stable security invoker set search_path='' as $$select private.jobin_company_jshop_inbox($1,$2,$3,$4)$$;
create function public.jobin_company_jshop_spam(p_company uuid,p_thread uuid,p_side text,p_spam boolean) returns void language sql security invoker set search_path='' as $$select private.jobin_company_jshop_spam($1,$2,$3,$4)$$;
revoke all on function private.jobin_company_jshop_open(uuid,uuid),
 public.jobin_company_jshop_open(uuid,uuid),
 private.jobin_company_jshop_send(uuid,uuid,text,uuid,text),
 public.jobin_company_jshop_send(uuid,uuid,text,uuid,text),
 private.jobin_company_jshop_messages(uuid,uuid,text,uuid,integer),
 public.jobin_company_jshop_messages(uuid,uuid,text,uuid,integer),
 private.jobin_company_jshop_inbox(uuid,text,uuid,integer),
 public.jobin_company_jshop_inbox(uuid,text,uuid,integer),
 private.jobin_company_jshop_spam(uuid,uuid,text,boolean),
 public.jobin_company_jshop_spam(uuid,uuid,text,boolean) from public,anon,authenticated,service_role;
grant execute on function private.jobin_company_jshop_open(uuid,uuid),
 public.jobin_company_jshop_open(uuid,uuid),
 private.jobin_company_jshop_send(uuid,uuid,text,uuid,text),
 public.jobin_company_jshop_send(uuid,uuid,text,uuid,text),
 private.jobin_company_jshop_messages(uuid,uuid,text,uuid,integer),
 public.jobin_company_jshop_messages(uuid,uuid,text,uuid,integer),
 private.jobin_company_jshop_inbox(uuid,text,uuid,integer),
 public.jobin_company_jshop_inbox(uuid,text,uuid,integer),
 private.jobin_company_jshop_spam(uuid,uuid,text,boolean),
 public.jobin_company_jshop_spam(uuid,uuid,text,boolean) to authenticated;
notify pgrst,'reload schema';
