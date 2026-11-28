-- W3-A/B candidate. Run only in disposable CI after the W2 and personal visibility contracts.
-- Existing RPCs, grants, stored cards and notes remain compatible; no hosted deployment implied.
-- The snapshot and move operate only on the authenticated owner's private collection.
create function jobeen_private.wallet_order_keys(p_owner uuid)
returns text[] language sql stable security invoker set search_path='' as $keys$
 select coalesce(array_agg(target_id::text||':'||card_side order by wallet_rank nulls last,created_at desc,target_id,card_side),'{}'::text[])
 from public.jobeen_saved_jcards where saver_id=p_owner
$keys$;
revoke all on function jobeen_private.wallet_order_keys(uuid) from public,anon,authenticated;

create function jobeen_private.wallet_order_snapshot()
returns jsonb language plpgsql stable security definer set search_path='' as $snapshot$
declare viewer uuid:=auth.uid(); keys text[];
begin
 if viewer is null or not exists(select 1 from public.profiles where id=viewer and deactivated_at is null) then return null; end if;
 keys:=jobeen_private.wallet_order_keys(viewer);
 return jsonb_build_object('version',md5(array_to_json(keys)::text),'total',cardinality(keys),'keys',to_jsonb(keys[1:250]));
end
$snapshot$;
revoke all on function jobeen_private.wallet_order_snapshot() from public,anon,authenticated;
grant execute on function jobeen_private.wallet_order_snapshot() to authenticated;
create function public.jobeen_wallet_order_snapshot()
returns jsonb language sql stable security invoker set search_path='' as $api$
 select jobeen_private.wallet_order_snapshot()
$api$;
revoke all on function public.jobeen_wallet_order_snapshot() from public,anon,authenticated;
grant execute on function public.jobeen_wallet_order_snapshot() to authenticated;

-- Move before/after an anchor in one transaction. The existing adjacent-move RPC
-- uses the same per-owner lock. Lock existing rows, reject stale snapshots and
-- update only those keys; a concurrent new save retains its unranked position.
create function jobeen_private.wallet_move_to(p_target uuid,p_side text,p_anchor uuid,p_anchor_side text,p_after boolean,p_version text)
returns boolean language plpgsql volatile security definer set search_path='' as $move$
declare viewer uuid:=auth.uid(); keys text[]; source_pos integer; anchor_pos integer; dest integer;
begin
 if viewer is null or p_target is null or p_anchor is null or p_after is null
 or p_side is null or p_side not in('personal','business')
 or p_anchor_side is null or p_anchor_side not in('personal','business')
 or p_version is null or length(p_version)<>32
 or not exists(select 1 from public.profiles where id=viewer and deactivated_at is null) then return false; end if;
 perform pg_advisory_xact_lock(hashtextextended(viewer::text,0));
 perform 1 from public.jobeen_saved_jcards where saver_id=viewer order by target_id,card_side for update;
 keys:=jobeen_private.wallet_order_keys(viewer);
 if md5(array_to_json(keys)::text)<>p_version then return false; end if;
 source_pos:=array_position(keys,p_target::text||':'||p_side);
 anchor_pos:=array_position(keys,p_anchor::text||':'||p_anchor_side);
 if source_pos is null or anchor_pos is null then return false; end if;
 if source_pos=anchor_pos then return true; end if;
 dest:=anchor_pos+case when p_after then 1 else 0 end-case when source_pos<anchor_pos then 1 else 0 end;
 if source_pos=dest then return true; end if;
 with ranked as (
  select key,ord::integer as pos from unnest(keys) with ordinality as ordered(key,ord)
 )
 update public.jobeen_saved_jcards s set wallet_rank=case
  when r.pos=source_pos then dest-1
  when source_pos<dest and r.pos>source_pos and r.pos<=dest then r.pos-2
  when source_pos>dest and r.pos>=dest and r.pos<source_pos then r.pos
  else r.pos-1 end
 from ranked r where s.saver_id=viewer and s.target_id::text||':'||s.card_side=r.key;
 return true;
end
$move$;
revoke all on function jobeen_private.wallet_move_to(uuid,text,uuid,text,boolean,text) from public,anon,authenticated;
grant execute on function jobeen_private.wallet_move_to(uuid,text,uuid,text,boolean,text) to authenticated;
create function public.jobeen_wallet_move_to(p_target uuid,p_side text,p_anchor uuid,p_anchor_side text,p_after boolean,p_version text)
returns boolean language sql volatile security invoker set search_path='' as $api$
 select jobeen_private.wallet_move_to(p_target,p_side,p_anchor,p_anchor_side,p_after,p_version)
$api$;
revoke all on function public.jobeen_wallet_move_to(uuid,text,uuid,text,boolean,text) from public,anon,authenticated;
grant execute on function public.jobeen_wallet_move_to(uuid,text,uuid,text,boolean,text) to authenticated;

-- W3-B: additive batch projection. The W2 preview already enforces ownership,
-- visibility, deactivation and blocking. Only the existing publicly displayed
-- primary profession and active official category are added, never credentials
-- or other private profile fields. The old RPC is unchanged.
create function jobeen_private.saved_jcard_previews_v2()
returns table(saver_id uuid,target_id uuid,card_side text,favorite boolean,created_at timestamptz,
 title text,subtitle text,available boolean,profession_code text,profession_label text,category_code text)
language sql stable security definer set search_path='' as $previews$
 select s.saver_id,s.target_id,s.card_side,s.favorite,s.created_at,s.title,s.subtitle,s.available,
  pc.code,pc.label,cat.code
 from jobeen_private.saved_jcard_previews() s
 left join public.person_professions pp on s.available and s.card_side='personal' and pp.worker_id=s.target_id and pp.primary_profession
 left join public.profession_catalog pc on pc.code=pp.profession_code and pc.active
 left join public.profession_categories cat on cat.code=pc.category and cat.active
 where s.saver_id=auth.uid()
 order by s.favorite desc,s.created_at desc
$previews$;
revoke all on function jobeen_private.saved_jcard_previews_v2() from public,anon,authenticated;
grant execute on function jobeen_private.saved_jcard_previews_v2() to authenticated;
create function public.jobeen_saved_jcard_previews_v2()
returns table(saver_id uuid,target_id uuid,card_side text,favorite boolean,created_at timestamptz,
 title text,subtitle text,available boolean,profession_code text,profession_label text,category_code text)
language sql stable security invoker set search_path='' as $api$
 select * from jobeen_private.saved_jcard_previews_v2()
$api$;
revoke all on function public.jobeen_saved_jcard_previews_v2() from public,anon,authenticated;
grant execute on function public.jobeen_saved_jcard_previews_v2() to authenticated;
