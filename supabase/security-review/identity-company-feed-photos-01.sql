-- Candidate: enterprise photos stay in the EXISTING private photo bucket,
-- even for app-public posts. No public CDN exposure and no file copies.
-- Install after identity-company-feed-01. Never apply to hosted without approval.
do $preflight$
begin
 if not exists(select 1 from storage.buckets where id='jobeen-private-post-photos' and public=false)
 then raise exception 'Private post bucket required';end if;
end $preflight$;

create function private.jobin_feed_photo_company(p_path text) returns uuid
language sql stable security definer set search_path='' as $fn$
 select p.id from public.profiles p where p.identity_kind='business'
 and p.id=case when split_part(p_path,'/',1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
 then split_part(p_path,'/',1)::uuid end
$fn$;
create function private.jobin_feed_company_manager(p_company uuid) returns boolean
language plpgsql stable security definer set search_path='' as $fn$
begin
 if p_company is null then return false;end if;
 perform private.jobin_workspace_require(p_company,'content.publish');
 return true;
 exception when insufficient_privilege then return false;
end $fn$;
create function private.jobin_feed_company_photo_upload(p_bucket text,p_path text) returns boolean
language sql stable security definer set search_path='' as $fn$
 select p_bucket='jobeen-private-post-photos'
 and coalesce(p_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$',false)
 and private.jobin_feed_company_manager(private.jobin_feed_photo_company(p_path))
$fn$;
revoke all on function private.jobin_feed_photo_company(text),private.jobin_feed_company_manager(uuid),private.jobin_feed_company_photo_upload(text,text) from public,anon,authenticated,service_role;
grant execute on function private.jobin_feed_photo_company(text) to anon,authenticated;
grant execute on function private.jobin_feed_company_manager(uuid),private.jobin_feed_company_photo_upload(text,text) to authenticated;

-- Keep the original personal combinations; the additional private bucket for
-- app-public photos is permitted only through the scoped company RPC.
alter table public.jobeen_feed_posts drop constraint jobeen_feed_post_audience_valid,
 add constraint jobeen_feed_post_audience_valid check (
 (audience='public' and not audience_followers and not audience_contacts and
 (photo_bucket='photo-posts' or (kind='photos' and photo_bucket='jobeen-private-post-photos')))
 or (audience='private' and (audience_followers or audience_contacts) and kind in ('text','photos')
 and photo_bucket='jobeen-private-post-photos'));
create policy jobin_feed_personal_bucket_insert on public.jobeen_feed_posts as restrictive for insert to authenticated
 with check(photo_bucket=case when audience='private' then 'jobeen-private-post-photos' else 'photo-posts' end);
create policy jobin_feed_personal_bucket_update on public.jobeen_feed_posts as restrictive for update to authenticated
 with check(photo_bucket=case when audience='private' then 'jobeen-private-post-photos' else 'photo-posts' end);

-- Explicit audience boundary for canonical businesses, including broad legacy
-- SELECT policies. Admin may see its own active private posts.
create function private.jobin_feed_company_audience(p_author uuid,p_audience text,p_followers boolean,p_contacts boolean)
returns boolean language sql stable security definer set search_path='' as $fn$
 select exists(select 1 from public.profiles p where p.id=p_author and (
 p.identity_kind='account' or (p.identity_kind='business' and auth.uid() is not null and (
 p_audience='public' or (p_audience='private' and (
 private.jobin_feed_company_manager(p_author)
 or (p_followers and exists(select 1 from public.profile_follows f where f.follower_id=auth.uid() and f.followed_id=p_author))
 or (p_contacts and exists(select 1 from public.jobeen_contact_requests c where c.status='accepted' and
 ((c.requester_id=p_author and c.recipient_id=auth.uid()) or (c.recipient_id=p_author and c.requester_id=auth.uid()))))
 ))))))
$fn$;
revoke all on function private.jobin_feed_company_audience(uuid,text,boolean,boolean) from public,anon,authenticated,service_role;
grant execute on function private.jobin_feed_company_audience(uuid,text,boolean,boolean) to anon,authenticated;
create policy jobin_feed_company_audience_boundary on public.jobeen_feed_posts as restrictive for select to anon,authenticated
 using(private.jobin_feed_company_audience(author_id,audience,audience_followers,audience_contacts));
create policy jobin_feed_company_manager_read on public.jobeen_feed_posts for select to authenticated
 using(removed_at is null and private.jobin_feed_company_manager(author_id));

create policy jobin_feed_company_photo_insert on storage.objects for insert to authenticated
 with check(private.jobin_feed_company_photo_upload(bucket_id,name));
create policy jobin_feed_company_photo_insert_boundary on storage.objects as restrictive for insert to authenticated
 with check(bucket_id not in ('photo-posts','jobeen-private-post-photos','jobeen-post-draft-photos')
 or private.jobin_feed_photo_company(name) is null or private.jobin_feed_company_photo_upload(bucket_id,name));
create policy jobin_feed_company_photo_immutable_update on storage.objects as restrictive for update to anon,authenticated
 using(bucket_id not in ('photo-posts','jobeen-private-post-photos','jobeen-post-draft-photos') or private.jobin_feed_photo_company(name) is null)
 with check(bucket_id not in ('photo-posts','jobeen-private-post-photos','jobeen-post-draft-photos') or private.jobin_feed_photo_company(name) is null);
create policy jobin_feed_company_photo_immutable_delete on storage.objects as restrictive for delete to anon,authenticated
 using(bucket_id not in ('photo-posts','jobeen-private-post-photos','jobeen-post-draft-photos') or private.jobin_feed_photo_company(name) is null);
create policy jobin_feed_company_photo_anon_insert on storage.objects as restrictive for insert to anon
 with check(bucket_id not in ('photo-posts','jobeen-private-post-photos','jobeen-post-draft-photos') or private.jobin_feed_photo_company(name) is null);

-- SECURITY INVOKER is intentional: referenced publication must be visible under
-- the caller's current post RLS, including block, audience, removal and activity.
create function private.jobin_feed_company_photo_visible(p_path text) returns boolean
language sql stable security invoker set search_path='' as $fn$
 select auth.uid() is not null and exists(select 1 from public.jobeen_feed_posts p
 where p.author_id=private.jobin_feed_photo_company(p_path) and p.removed_at is null
 and p.photo_bucket='jobeen-private-post-photos' and p_path=any(p.photo_paths))
$fn$;
revoke all on function private.jobin_feed_company_photo_visible(text) from public,anon,authenticated,service_role;
grant execute on function private.jobin_feed_company_photo_visible(text) to anon,authenticated;
create policy jobin_feed_company_photo_read on storage.objects for select to authenticated
 using(bucket_id='jobeen-private-post-photos' and private.jobin_feed_company_photo_visible(name));
create policy jobin_feed_company_photo_read_boundary on storage.objects as restrictive for select to anon,authenticated
 using(bucket_id not in ('photo-posts','jobeen-private-post-photos','jobeen-post-draft-photos')
 or private.jobin_feed_photo_company(name) is null
 or (bucket_id='jobeen-private-post-photos' and private.jobin_feed_company_photo_visible(name)));
-- If the previous privacy candidate is installed, extend only its private-photo
-- branch. The personal, story and draft conditions are unchanged.
do $compat$
begin
 if exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='jobeen_social_private_object_boundary') then
 execute $policy$alter policy jobeen_social_private_object_boundary on storage.objects using (
 bucket_id not in ('jobeen-private-post-photos','jobeen-post-draft-photos','jobeen-story-media')
 or ((select auth.uid()) is not null and (
 split_part(name,'/',1)=(select auth.uid())::text
 or (bucket_id='jobeen-private-post-photos' and (private.jobin_feed_company_photo_visible(name) or exists(
 select 1 from public.jobeen_feed_posts p where p.photo_bucket='jobeen-private-post-photos'
 and p.audience='private' and p.removed_at is null and objects.name=any(p.photo_paths)
 and split_part(objects.name,'/',1)=p.author_id::text)))
 or (bucket_id='jobeen-story-media' and exists(
 select 1 from public.jobeen_stories s where s.photo_path=objects.name and s.expires_at>now()
 and split_part(objects.name,'/',1)=s.author_id::text))
 )))$policy$;
 end if;
end $compat$;

-- Indexed reference check avoids a per-photo full scan and prevents reusing a
-- photo from another post/audience, including removed posts.
create index jobin_feed_photo_reference on public.jobeen_feed_posts using gin(photo_paths) where photo_bucket='jobeen-private-post-photos';
create function private.jobin_company_publish_post(p_company uuid,p_post uuid,p_body text,p_paths text[],p_alt text[],p_audience text,p_followers boolean,p_contacts boolean)
returns uuid language plpgsql security definer set search_path='' as $fn$
declare a uuid; old_post public.jobeen_feed_posts%rowtype; k text; b text;
begin
 if p_company is null or p_post is null or p_post='00000000-0000-0000-0000-000000000000'::uuid
 or p_body is null or char_length(btrim(p_body))>2000 or p_paths is null or p_alt is null
 or cardinality(p_paths)>10 or (cardinality(p_paths)=0 and btrim(p_body)='')
 or cardinality(p_alt) not in (0,cardinality(p_paths))
 or exists(select 1 from unnest(p_alt) x where x is null or char_length(x)>500)
 or p_audience is null or p_audience not in ('public','private') or p_followers is null or p_contacts is null
 or (p_audience='public' and (p_followers or p_contacts)) or (p_audience='private' and not(p_followers or p_contacts))
 then raise exception 'Invalid publication' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));
 a:=private.jobin_workspace_require(p_company,'content.publish');
 k:=case when cardinality(p_paths)>0 then 'photos' else 'text' end;
 b:=case when k='photos' or p_audience='private' then 'jobeen-private-post-photos' else 'photo-posts' end;
 select * into old_post from public.jobeen_feed_posts p where p.id=p_post;
 if found then
 if old_post.author_id=p_company and old_post.kind=k and old_post.body=btrim(p_body)
 and old_post.photo_paths=p_paths and old_post.photo_alt_texts=p_alt and old_post.audience=p_audience
 and old_post.audience_followers=p_followers and old_post.audience_contacts=p_contacts
 and old_post.removed_at is null and exists(select 1 from private.jobin_company_post_provenance r where r.post_id=p_post and r.company_id=p_company and r.created_by_actor=a)
 then return p_post;end if;
 raise exception 'Publication unavailable' using errcode='42501';
 end if;
 if (select count(distinct path) from unnest(p_paths) q(path))<>cardinality(p_paths)
 or exists(select 1 from unnest(p_paths) q(path) where not coalesce(private.jobin_feed_company_photo_upload(b,q.path),false)
 or private.jobin_feed_photo_company(q.path) is distinct from p_company
 or not exists(select 1 from storage.objects o where o.bucket_id=b and o.name=q.path))
 or (cardinality(p_paths)>0 and exists(select 1 from public.jobeen_feed_posts p where p.photo_bucket=b and p.photo_paths&&p_paths))
 then raise exception 'Photo unavailable' using errcode='42501';end if;
 insert into public.jobeen_feed_posts(id,author_id,body,kind,photo_paths,photo_alt_texts,audience,audience_followers,audience_contacts,photo_bucket)
 values(p_post,p_company,btrim(p_body),k,p_paths,p_alt,p_audience,p_followers,p_contacts,b);
 insert into private.jobin_company_post_provenance(post_id,company_id,created_by_actor) values(p_post,p_company,a);
 return p_post;
end $fn$;
create function public.jobin_company_publish_post(p_company uuid,p_post uuid,p_body text,p_paths text[],p_alt text[],p_audience text,p_followers boolean,p_contacts boolean)
returns uuid language sql security invoker set search_path='' as $$select private.jobin_company_publish_post($1,$2,$3,$4,$5,$6,$7,$8)$$;
revoke all on function private.jobin_company_publish_post(uuid,uuid,text,text[],text[],text,boolean,boolean),public.jobin_company_publish_post(uuid,uuid,text,text[],text[],text,boolean,boolean) from public,anon,authenticated,service_role;
grant execute on function private.jobin_company_publish_post(uuid,uuid,text,text[],text[],text,boolean,boolean),public.jobin_company_publish_post(uuid,uuid,text,text[],text[],text,boolean,boolean) to authenticated;
notify pgrst,'reload schema';
