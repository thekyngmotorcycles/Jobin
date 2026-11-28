-- Candidate only; apply after explicit hosted approval and isolated database tests.
-- Additive owner-private fields; existing saves and old preview RPC remain intact.
-- Requires saved-jcard-visibility.sql. No cached public identities or contact details.
alter table public.jobeen_saved_jcards
 add column wallet_note text not null default '' check(char_length(wallet_note)<=500),
 add column wallet_groups text[] not null default '{}' check(cardinality(wallet_groups)<=8 and array_position(wallet_groups,null) is null and char_length(array_to_string(wallet_groups,''))<=320),
 add column wallet_tags text[] not null default '{}' check(cardinality(wallet_tags)<=8 and array_position(wallet_tags,null) is null and char_length(array_to_string(wallet_tags,''))<=320),
 add column wallet_rank integer check(wallet_rank>=0),
 add column wallet_open_count integer not null default 0 check(wallet_open_count>=0),
 add column wallet_last_opened timestamptz;

-- Protect the existing collection boundary; only direct edits to private note/groups/tags are allowed.
revoke insert on public.jobeen_saved_jcards from authenticated;
grant insert(saver_id,target_id,card_side) on public.jobeen_saved_jcards to authenticated;
grant update(wallet_note,wallet_groups,wallet_tags) on public.jobeen_saved_jcards to authenticated;

-- Only a deliberate open of an existing currently public card is counted.
-- Privileged helpers reside in the non-exposed schema with identity and ownership checks.
create function jobeen_private.wallet_record_open(p_target uuid,p_side text)
returns boolean language plpgsql volatile security definer set search_path='' as $fn$
declare viewer uuid:=auth.uid(); affected integer;
begin
 if viewer is null or not coalesce(jobeen_private.can_bookmark_jcard(p_target,p_side),false) then return false; end if;
 update public.jobeen_saved_jcards set wallet_open_count=least(wallet_open_count::bigint+1,2147483647)::integer,wallet_last_opened=clock_timestamp()
 where saver_id=viewer and target_id=p_target and card_side=p_side;
 get diagnostics affected=row_count;
 return affected=1;
end
$fn$;
revoke all on function jobeen_private.wallet_record_open(uuid,text) from public,anon,authenticated;
grant execute on function jobeen_private.wallet_record_open(uuid,text) to authenticated;
create function public.jobeen_wallet_record_open(p_target uuid,p_side text)
returns boolean language sql volatile security invoker set search_path='' as $fn$
 select jobeen_private.wallet_record_open(p_target,p_side)
$fn$;
revoke all on function public.jobeen_wallet_record_open(uuid,text) from public,anon,authenticated;
grant execute on function public.jobeen_wallet_record_open(uuid,text) to authenticated;

-- Atomic adjacent move over the complete private collection. New saves sort after ranked cards.
create function jobeen_private.wallet_move(p_target uuid,p_side text,p_direction integer)
returns boolean language plpgsql volatile security definer set search_path='' as $fn$
declare viewer uuid:=auth.uid(); current_position integer; other_position integer;
begin
 if viewer is null or p_direction is null or p_direction not in(-1,1) or p_side is null or p_side not in('personal','business') or not exists(select 1 from public.profiles where id=viewer and deactivated_at is null) then return false; end if;
 perform pg_advisory_xact_lock(hashtextextended(viewer::text,0));
 -- Lock current rows and compute deterministic full-collection ranks.
 perform 1 from public.jobeen_saved_jcards where saver_id=viewer order by target_id,card_side for update;
 with ranked as (
  select target_id,card_side,(row_number() over(order by wallet_rank nulls last,created_at desc,target_id,card_side)-1)::integer as position
  from public.jobeen_saved_jcards where saver_id=viewer
 ) select position into current_position from ranked where target_id=p_target and card_side=p_side;
 if current_position is null then return false; end if;
 other_position:=current_position+p_direction;
 if other_position<0 or other_position>=(select count(*) from public.jobeen_saved_jcards where saver_id=viewer) then return false; end if;
 with ranked as (
  select target_id,card_side,(row_number() over(order by wallet_rank nulls last,created_at desc,target_id,card_side)-1)::integer as position
  from public.jobeen_saved_jcards where saver_id=viewer
 ) update public.jobeen_saved_jcards s set wallet_rank=case when r.position=current_position then other_position when r.position=other_position then current_position else r.position end
 from ranked r where s.saver_id=viewer and s.target_id=r.target_id and s.card_side=r.card_side;
 return true;
end
$fn$;
revoke all on function jobeen_private.wallet_move(uuid,text,integer) from public,anon,authenticated;
grant execute on function jobeen_private.wallet_move(uuid,text,integer) to authenticated;
create function public.jobeen_wallet_move(p_target uuid,p_side text,p_direction integer)
returns boolean language sql volatile security invoker set search_path='' as $fn$
 select jobeen_private.wallet_move(p_target,p_side,p_direction)
$fn$;
revoke all on function public.jobeen_wallet_move(uuid,text,integer) from public,anon,authenticated;
grant execute on function public.jobeen_wallet_move(uuid,text,integer) to authenticated;
