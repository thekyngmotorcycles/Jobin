-- W3.1 candidate, isolated CI only until hosted authorization.
-- Extend the proven visibility-scoped W3 preview, never the private saved rows.
-- Background selection is currently local-only; do not publish local preferences.
create function jobeen_private.saved_jcard_previews_v3()
returns table(saver_id uuid,target_id uuid,card_side text,favorite boolean,created_at timestamptz,
 title text,subtitle text,available boolean,profession_code text,profession_label text,category_code text,work_status text,avatar_ref text,
 wallet_note text,wallet_groups text[],wallet_tags text[],wallet_rank integer,wallet_open_count integer,wallet_last_opened timestamptz)
language sql stable security definer set search_path='' as $preview$
 select s.saver_id,s.target_id,s.card_side,s.favorite,s.created_at,s.title,s.subtitle,s.available,
  s.profession_code,s.profession_label,s.category_code,s.work_status,
  case when s.available and s.card_side='personal' then nullif(btrim(p.avatar_path),'')
       when s.available and s.card_side='business' then nullif(btrim(b.avatar_url),'') end,
  m.wallet_note,m.wallet_groups,m.wallet_tags,m.wallet_rank,m.wallet_open_count,m.wallet_last_opened
 from jobeen_private.saved_jcard_previews_v2() s
 left join public.profiles p on s.available and s.card_side='personal' and p.id=s.target_id
 -- The upstream preview has already checked the viewer, blocking, face visibility,
 -- deactivation and existence. Join only matching owner rows, never scan the global
 -- business projection or return its contact fields.
 join public.jobeen_saved_jcards m on m.saver_id=s.saver_id and m.target_id=s.target_id and m.card_side=s.card_side
 left join public.jcard_business_details b on s.available and s.card_side='business' and b.owner_id=s.target_id
 where s.saver_id=auth.uid()
 order by s.favorite desc,s.created_at desc
$preview$;
revoke all on function jobeen_private.saved_jcard_previews_v3() from public,anon,authenticated;
grant execute on function jobeen_private.saved_jcard_previews_v3() to authenticated;
create function public.jobeen_saved_jcard_previews_v3()
returns table(saver_id uuid,target_id uuid,card_side text,favorite boolean,created_at timestamptz,
 title text,subtitle text,available boolean,profession_code text,profession_label text,category_code text,work_status text,avatar_ref text,
 wallet_note text,wallet_groups text[],wallet_tags text[],wallet_rank integer,wallet_open_count integer,wallet_last_opened timestamptz)
language sql stable security invoker set search_path='' as $api$
 select * from jobeen_private.saved_jcard_previews_v3()
$api$;
revoke all on function public.jobeen_saved_jcard_previews_v3() from public,anon,authenticated;
grant execute on function public.jobeen_saved_jcard_previews_v3() to authenticated;
