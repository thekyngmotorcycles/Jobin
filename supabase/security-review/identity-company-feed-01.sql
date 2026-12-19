-- IDENTITY-01 candidate. Canonical enterprise author, human actor.
-- Reuse the existing Home feed and engagement. Initially text/public only:
-- photos, private audience, Live, Flashes, JShop require their own boundaries.
-- Do not activate or apply to hosted data before the integrated rollout.
create table private.jobin_company_post_provenance(
 post_id uuid primary key references public.jobeen_feed_posts(id) on delete restrict,
 company_id uuid not null references public.companies(profile_id) on delete restrict,
 created_by_actor uuid not null references auth.users(id) on delete restrict,
 removed_by_actor uuid references auth.users(id) on delete restrict
);
alter table private.jobin_company_post_provenance enable row level security;
revoke all on private.jobin_company_post_provenance from public,anon,authenticated,service_role;

-- Do not rely on a client-provided actor or broad legacy RLS policies.
-- Unknown identities fail closed for mutations; old account writes are unchanged.
create function private.jobin_feed_account_author(p_author uuid)
returns boolean language sql stable security definer set search_path='' as $fn$
 select exists(select 1 from public.profiles p where p.id=p_author and p.identity_kind='account' and p.login_user_id=p.id)
$fn$;
revoke all on function private.jobin_feed_account_author(uuid) from public,anon,authenticated,service_role;
grant execute on function private.jobin_feed_account_author(uuid) to authenticated;
create policy jobin_feed_company_insert_boundary on public.jobeen_feed_posts as restrictive for insert to authenticated
 with check(private.jobin_feed_account_author(author_id));
create policy jobin_feed_company_update_boundary on public.jobeen_feed_posts as restrictive for update to authenticated
 using(private.jobin_feed_account_author(author_id)) with check(private.jobin_feed_account_author(author_id));
create policy jobin_feed_company_delete_boundary on public.jobeen_feed_posts as restrictive for delete to authenticated
 using(private.jobin_feed_account_author(author_id));

-- Preserve the prior audience rules. Add a mandatory app-only viewer and block
-- boundary for canonical company posts, regardless of permissive legacy reads.
create function private.jobin_feed_company_viewer(p_author uuid,p_removed timestamptz)
returns boolean language sql stable security definer set search_path='' as $fn$
 select exists(select 1 from public.profiles p where p.id=p_author and (
 p.identity_kind='account' or (p.identity_kind='business' and p.deactivated_at is null and p_removed is null
 and exists(select 1 from public.profiles v where v.id=auth.uid() and v.login_user_id=v.id and v.deactivated_at is null)
 and not private.is_blocked(p_author,auth.uid()))))
$fn$;
revoke all on function private.jobin_feed_company_viewer(uuid,timestamptz) from public,anon,authenticated,service_role;
grant execute on function private.jobin_feed_company_viewer(uuid,timestamptz) to anon,authenticated;
create policy jobin_feed_company_view_boundary on public.jobeen_feed_posts as restrictive for select to anon,authenticated
 using(private.jobin_feed_company_viewer(author_id,removed_at));

create function private.jobin_company_publish_text(p_company uuid,p_post uuid,p_body text)
returns uuid language plpgsql security definer set search_path='' as $fn$
declare a uuid; old_post public.jobeen_feed_posts%rowtype;
begin
 if p_company is null or p_post is null or p_post='00000000-0000-0000-0000-000000000000'::uuid
 or coalesce(char_length(btrim(p_body)),0) not between 1 and 2000
 then raise exception 'Invalid publication' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));
 a:=private.jobin_workspace_require(p_company,'content.publish');
 select * into old_post from public.jobeen_feed_posts p where p.id=p_post;
 if found then
  -- Retry of the exact same request is safe; never claim an existing post.
  if old_post.author_id=p_company and old_post.kind='text' and old_post.body=btrim(p_body)
   and old_post.removed_at is null and exists(select 1 from private.jobin_company_post_provenance r
    where r.post_id=p_post and r.company_id=p_company and r.created_by_actor=a)
  then return p_post;end if;
  raise exception 'Publication unavailable' using errcode='42501';
 end if;
 insert into public.jobeen_feed_posts(id,author_id,body,kind,audience,audience_followers,audience_contacts,photo_bucket)
 values(p_post,p_company,btrim(p_body),'text','public',false,false,'photo-posts');
 insert into private.jobin_company_post_provenance(post_id,company_id,created_by_actor) values(p_post,p_company,a);
 return p_post;
end $fn$;

create function private.jobin_company_remove_post(p_company uuid,p_post uuid)
returns void language plpgsql security definer set search_path='' as $fn$
declare a uuid;
begin
 if p_company is null or p_post is null then raise exception 'Publication unavailable' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));
 a:=private.jobin_workspace_require(p_company,'content.publish');
 update public.jobeen_feed_posts p set removed_at=now()
 where p.id=p_post and p.author_id=p_company and p.removed_at is null
 and exists(select 1 from private.jobin_company_post_provenance r where r.post_id=p.id and r.company_id=p_company);
 if not found then raise exception 'Publication unavailable' using errcode='42501';end if;
 update private.jobin_company_post_provenance set removed_by_actor=a where post_id=p_post and company_id=p_company;
end $fn$;

create function public.jobin_company_publish_text(p_company uuid,p_post uuid,p_body text)
returns uuid language sql security invoker set search_path='' as $$select private.jobin_company_publish_text($1,$2,$3)$$;
create function public.jobin_company_remove_post(p_company uuid,p_post uuid)
returns void language sql security invoker set search_path='' as $$select private.jobin_company_remove_post($1,$2)$$;
revoke all on function private.jobin_company_publish_text(uuid,uuid,text),private.jobin_company_remove_post(uuid,uuid),
 public.jobin_company_publish_text(uuid,uuid,text),public.jobin_company_remove_post(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function private.jobin_company_publish_text(uuid,uuid,text),private.jobin_company_remove_post(uuid,uuid),
 public.jobin_company_publish_text(uuid,uuid,text),public.jobin_company_remove_post(uuid,uuid) to authenticated;
notify pgrst,'reload schema';
