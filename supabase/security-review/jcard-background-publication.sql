-- REVIEW only: apply hosted after separate owner approval.
-- Explicitly published cosmetic ID only; no private local data or paid entitlement enforcement.
create table public.jobeen_jcard_backgrounds(
 owner_id uuid not null references public.profiles(id) on delete cascade,
 card_side text not null check(card_side in ('personal','business')),
 background_id text not null check(background_id in ('original','classic-off-white','classic-mocha','classic-camel','classic-grey','classic-dove-grey','classic-navy','classic-blush','classic-dark-teal','classic-grey-blue','pearl-ripple','obsidian-silk','champagne-arc','graphite-wave','ivory-contour','rose-quartz','emerald-satin','silver-fog','bronze-dune','finish-nocturne','finish-neon-carbon','finish-pearl-paper','finish-pink-wave','finish-black-roses','finish-silver-royal','finish-golden-wave','finish-black-gold','finish-chrome-wave','finish-black-titanium')),
 primary key(owner_id,card_side)
);
alter table public.jobeen_jcard_backgrounds enable row level security;
revoke all on public.jobeen_jcard_backgrounds from public,anon,authenticated;
grant select,insert on public.jobeen_jcard_backgrounds to authenticated;
grant update(background_id) on public.jobeen_jcard_backgrounds to authenticated;
create policy "jcard background visible" on public.jobeen_jcard_backgrounds for select to authenticated using(
 (owner_id=(select auth.uid()) and exists(select 1 from public.profiles p where p.id=owner_id and p.deactivated_at is null))
 or jobeen_private.can_bookmark_jcard(owner_id,card_side)
);
create policy "jcard background owner insert" on public.jobeen_jcard_backgrounds for insert to authenticated with check(
 owner_id=(select auth.uid()) and exists(select 1 from public.profiles p where p.id=owner_id and p.deactivated_at is null)
);
create policy "jcard background owner update" on public.jobeen_jcard_backgrounds for update to authenticated using(
 owner_id=(select auth.uid()) and exists(select 1 from public.profiles p where p.id=owner_id and p.deactivated_at is null)
) with check(owner_id=(select auth.uid()));
-- Atomic upsert sets only the mutable column, keeping ownership and face immutable.
create function public.jobeen_publish_jcard_background(p_owner uuid,p_side text,p_background text)
returns void language plpgsql security invoker set search_path='' as $publish$
begin
 if p_owner is distinct from (select auth.uid()) or (select auth.uid()) is null then
  raise exception 'Appearance owner mismatch' using errcode='42501';
 end if;
 insert into public.jobeen_jcard_backgrounds(owner_id,card_side,background_id)
 values(p_owner,p_side,p_background)
 on conflict(owner_id,card_side) do update set background_id=excluded.background_id;
end
$publish$;
revoke all on function public.jobeen_publish_jcard_background(uuid,text,text) from public,anon,authenticated;
grant execute on function public.jobeen_publish_jcard_background(uuid,text,text) to authenticated;
-- One batch, same existing v3 authorization and metadata; no copies into Wallet rows.
create function public.jobeen_saved_jcard_previews_v4()
returns table(saver_id uuid,target_id uuid,card_side text,favorite boolean,created_at timestamptz,
 title text,subtitle text,available boolean,profession_code text,profession_label text,category_code text,work_status text,avatar_ref text,
 wallet_note text,wallet_groups text[],wallet_tags text[],wallet_rank integer,wallet_open_count integer,wallet_last_opened timestamptz,background_id text)
language sql stable security invoker set search_path='' as $preview$
 select s.*,case when s.available then b.background_id end
 from public.jobeen_saved_jcard_previews_v3() s
 left join public.jobeen_jcard_backgrounds b on s.available and b.owner_id=s.target_id and b.card_side=s.card_side
$preview$;
revoke all on function public.jobeen_saved_jcard_previews_v4() from public,anon,authenticated;
grant execute on function public.jobeen_saved_jcard_previews_v4() to authenticated;
