-- Candidate only. Apply in a single transaction after separate hosted approval.
-- Requires the published background and Wallet v4 contracts, the existing review aggregate,
-- and the separately approved jcard-metal-refinement.sql for saving the two new metals.
alter table public.jobeen_jcard_backgrounds add column engraving_id text not null default 'none'
 check(engraving_id in ('none','a2','b1','c1','d3','e1','f','g','h1','i','j1'));
grant update(engraving_id) on public.jobeen_jcard_backgrounds to authenticated;

alter table public.jcard_visibility add column business_show_reviews boolean not null default false;

create function public.jobeen_publish_jcard_appearance(p_owner uuid,p_side text,p_background text,p_engraving text)
returns void language plpgsql security invoker set search_path='' as $publish$
begin
 if p_owner is distinct from (select auth.uid()) or (select auth.uid()) is null then
  raise exception 'Appearance owner mismatch' using errcode='42501';
 end if;
 insert into public.jobeen_jcard_backgrounds(owner_id,card_side,background_id,engraving_id)
 values(p_owner,p_side,p_background,p_engraving)
 on conflict(owner_id,card_side) do update
 set background_id=excluded.background_id,engraving_id=excluded.engraving_id;
end
$publish$;
revoke all on function public.jobeen_publish_jcard_appearance(uuid,text,text,text) from public,anon,authenticated;
grant execute on function public.jobeen_publish_jcard_appearance(uuid,text,text,text) to authenticated;

create function public.jobeen_saved_jcard_previews_v5()
returns table(saver_id uuid,target_id uuid,card_side text,favorite boolean,created_at timestamptz,
 title text,subtitle text,available boolean,profession_code text,profession_label text,category_code text,work_status text,avatar_ref text,
 wallet_note text,wallet_groups text[],wallet_tags text[],wallet_rank integer,wallet_open_count integer,wallet_last_opened timestamptz,
 background_id text,engraving_id text,business_review_rating numeric,business_review_count integer)
language sql stable security invoker set search_path='' as $preview$
 select s.*,b.background_id,b.engraving_id,r.average_rating,case when v.business_show_reviews is true then coalesce(r.review_count,0) end
 from public.jobeen_saved_jcard_previews_v3() s
 left join public.jobeen_jcard_backgrounds b on s.available and b.owner_id=s.target_id and b.card_side=s.card_side
 left join public.jcard_visibility v on s.available and s.card_side='business' and v.owner_id=s.target_id and v.business_show_reviews
 left join public.jcard_business_ratings r on v.business_show_reviews is true and r.business_owner_id=v.owner_id
$preview$;
revoke all on function public.jobeen_saved_jcard_previews_v5() from public,anon,authenticated;
grant execute on function public.jobeen_saved_jcard_previews_v5() to authenticated;

-- Hash the extended authorized payload so favorites and cached rows see changes on revalidation.
create or replace function public.jobeen_saved_jcard_delta(p_known jsonb default '{}'::jsonb)
returns jsonb language plpgsql stable security invoker set search_path='' as $delta$
declare result jsonb;
begin
 if auth.uid() is null then raise exception 'Authentication required' using errcode='42501'; end if;
 if p_known is null or jsonb_typeof(p_known)<>'object' or octet_length(p_known::text)>32768 then
  raise exception 'Invalid Wallet versions' using errcode='22023';
 end if;
 if (select count(*) from jsonb_object_keys(p_known))>250 then
  raise exception 'Too many Wallet versions' using errcode='22023';
 end if;
 with current_rows as materialized (
  select s.target_id::text||':'||s.card_side as key,s.available,s.favorite,s.created_at,to_jsonb(s) as payload
  from public.jobeen_saved_jcard_previews_v5() s where s.saver_id=auth.uid()
 ), versions as (
  select *,encode(sha256(convert_to(payload::text,'UTF8')),'hex') as version from current_rows
 )
 select coalesce(jsonb_agg(
  case when available and p_known->>key=version then
   jsonb_build_object('key',key,'version',version,'available',true)
  else jsonb_build_object('key',key,'version',version,'available',available,'row',payload) end
  order by favorite desc,created_at desc,key),'[]'::jsonb) into result from versions;
 return result;
end
$delta$;
revoke all on function public.jobeen_saved_jcard_delta(jsonb) from public,anon,authenticated;
grant execute on function public.jobeen_saved_jcard_delta(jsonb) to authenticated;

-- Client rollback can leave the columns and v5 read contract in place.
-- To roll back the delta contract, restore jcard-wallet-delta.sql with CREATE OR REPLACE.
-- Retain the new columns to preserve settings already saved by owners.
