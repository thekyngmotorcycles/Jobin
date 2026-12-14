-- Compatibility preflight: fail before creating objects if required W2/public
-- contact contracts are absent. This is a candidate, not an automatic migration.
do $preflight$
begin
 if to_regprocedure('jobeen_private.can_bookmark_jcard(uuid,text)') is null
 or to_regprocedure('jobeen_private.saved_jcard_previews()') is null
 or to_regprocedure('public.jcard_public_contact_details(uuid)') is null
 or to_regprocedure('jobeen_private.public_business_card_rows()') is null
 or to_regprocedure('public.jobeen_wallet_move(uuid,text,integer)') is null then
  raise exception 'W3 Wallet prerequisite contracts missing';
 end if;
end
$preflight$;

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

-- W3-C: a new explicit, owner-private purpose-specific opt-in, independent
-- of profile availability and of phone/email sharing. No existing user opts in.
create table jobeen_private.wallet_availability_consent (
 owner_id uuid primary key references public.profiles(id) on delete cascade,
 shared boolean not null default false
);
alter table jobeen_private.wallet_availability_consent enable row level security;
revoke all on jobeen_private.wallet_availability_consent from public,anon,authenticated;
create policy wallet_availability_own on jobeen_private.wallet_availability_consent for all to authenticated
 using(owner_id=(select auth.uid())) with check(owner_id=(select auth.uid()));

create function jobeen_private.wallet_availability_preference()
returns boolean language sql stable security definer set search_path='' as $pref$
 select coalesce((select c.shared from jobeen_private.wallet_availability_consent c
 join public.profiles p on p.id=c.owner_id and p.deactivated_at is null
 where c.owner_id=auth.uid()),false)
$pref$;
revoke all on function jobeen_private.wallet_availability_preference() from public,anon,authenticated;
grant execute on function jobeen_private.wallet_availability_preference() to authenticated;
create function public.jobeen_wallet_availability_preference()
returns boolean language sql stable security invoker set search_path='' as $api$
 select jobeen_private.wallet_availability_preference()
$api$;
revoke all on function public.jobeen_wallet_availability_preference() from public,anon,authenticated;
grant execute on function public.jobeen_wallet_availability_preference() to authenticated;

create function jobeen_private.wallet_set_availability_preference(p_shared boolean)
returns boolean language plpgsql volatile security definer set search_path='' as $pref$
declare viewer uuid:=auth.uid();
begin
 if viewer is null or p_shared is null or not exists(select 1 from public.profiles where id=viewer and deactivated_at is null) then return false; end if;
 insert into jobeen_private.wallet_availability_consent(owner_id,shared) values(viewer,p_shared)
 on conflict(owner_id) do update set shared=excluded.shared;
 return true;
end
$pref$;
revoke all on function jobeen_private.wallet_set_availability_preference(boolean) from public,anon,authenticated;
grant execute on function jobeen_private.wallet_set_availability_preference(boolean) to authenticated;
create function public.jobeen_wallet_set_availability_preference(p_shared boolean)
returns boolean language sql volatile security invoker set search_path='' as $api$
 select jobeen_private.wallet_set_availability_preference(p_shared)
$api$;
revoke all on function public.jobeen_wallet_set_availability_preference(boolean) from public,anon,authenticated;
grant execute on function public.jobeen_wallet_set_availability_preference(boolean) to authenticated;

-- W3-B: additive batch projection. The W2 preview already enforces ownership,
-- visibility, deactivation and blocking. Only the existing publicly displayed
-- primary profession and active official category are added, never credentials
-- or other private profile fields. The old RPC is unchanged.
create function jobeen_private.saved_jcard_previews_v2()
returns table(saver_id uuid,target_id uuid,card_side text,favorite boolean,created_at timestamptz,
 title text,subtitle text,available boolean,profession_code text,profession_label text,category_code text,work_status text)
language sql stable security definer set search_path='' as $previews$
 select s.saver_id,s.target_id,s.card_side,s.favorite,s.created_at,s.title,s.subtitle,s.available,
  pc.code,pc.label,cat.code,case when consent.shared and jp.availability in ('ACTIVE','AVAILABLE') then jp.availability end
 from jobeen_private.saved_jcard_previews() s
 left join public.person_professions pp on s.available and s.card_side='personal' and pp.worker_id=s.target_id and pp.primary_profession
 left join public.profession_catalog pc on pc.code=pp.profession_code and pc.active
 left join public.profession_categories cat on cat.code=pc.category and cat.active
 left join jobeen_private.wallet_availability_consent consent on s.available and s.card_side='personal' and consent.owner_id=s.target_id and consent.shared
 left join public.jcard_profiles jp on consent.owner_id=jp.profile_id
 where s.saver_id=auth.uid()
 order by s.favorite desc,s.created_at desc
$previews$;
revoke all on function jobeen_private.saved_jcard_previews_v2() from public,anon,authenticated;
grant execute on function jobeen_private.saved_jcard_previews_v2() to authenticated;
create function public.jobeen_saved_jcard_previews_v2()
returns table(saver_id uuid,target_id uuid,card_side text,favorite boolean,created_at timestamptz,
 title text,subtitle text,available boolean,profession_code text,profession_label text,category_code text,work_status text)
language sql stable security invoker set search_path='' as $api$
 select * from jobeen_private.saved_jcard_previews_v2()
$api$;
revoke all on function public.jobeen_saved_jcard_previews_v2() from public,anon,authenticated;
grant execute on function public.jobeen_saved_jcard_previews_v2() to authenticated;

-- W3-D: revalidate saved reference and current face at the moment of action.
-- Reuse masked contact projections. No login contacts, no raw contact reads,
-- no contact values in the gallery preview, no writes or opening counters.
-- Message eligibility here only authorizes navigation; existing message API
-- still enforces requests, blocks, membership and all send permissions.
create function jobeen_private.wallet_contact_action(p_target uuid,p_side text,p_kind text)
returns jsonb language plpgsql stable security definer set search_path='' as $contact$
declare viewer uuid:=auth.uid(); details jsonb; contact_value text;
begin
 if viewer is null or p_kind is null or p_kind not in ('message','phone','email')
 or not coalesce(jobeen_private.can_bookmark_jcard(p_target,p_side),false)
 or not exists(select 1 from public.jobeen_saved_jcards where saver_id=viewer and target_id=p_target and card_side=p_side) then return null; end if;
 if p_kind='message' then return jsonb_build_object('allowed',true); end if;
 if p_side='personal' then
  -- Hosted and isolated contracts share this purpose-specific masked RPC.
  -- The visibility and own-saved-reference checks above are mandatory even
  -- on hosted legacy versions. Never fall back to authentication contacts.
  details:=public.jcard_public_contact_details(p_target);
  if p_kind='phone' then contact_value:=coalesce(nullif(btrim(details->>'phone_primary'),''),nullif(btrim(details->>'phone_secondary'),''));
  else contact_value:=coalesce(nullif(btrim(details->>'email_primary'),''),nullif(btrim(details->>'email_secondary'),'')); end if;
 elsif p_side='business' then
  select case when p_kind='phone' then coalesce(nullif(btrim(b.phone),''),nullif(btrim(b.phone_secondary),''))
  else coalesce(nullif(btrim(b.email),''),nullif(btrim(b.email_secondary),'')) end into contact_value
  from jobeen_private.public_business_card_rows() b where b.owner_id=p_target;
 end if;
 if contact_value is null then return null; end if;
 return jsonb_build_object('allowed',true,'value',contact_value);
end
$contact$;
revoke all on function jobeen_private.wallet_contact_action(uuid,text,text) from public,anon,authenticated;
grant execute on function jobeen_private.wallet_contact_action(uuid,text,text) to authenticated;
create function public.jobeen_wallet_contact_action(p_target uuid,p_side text,p_kind text)
returns jsonb language sql stable security invoker set search_path='' as $api$
 select jobeen_private.wallet_contact_action(p_target,p_side,p_kind)
$api$;
revoke all on function public.jobeen_wallet_contact_action(uuid,text,text) from public,anon,authenticated;
grant execute on function public.jobeen_wallet_contact_action(uuid,text,text) to authenticated;
