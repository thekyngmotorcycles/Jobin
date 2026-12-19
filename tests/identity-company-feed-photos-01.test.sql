-- Disposable metadata/RLS exercise, same transaction as canonical identity.
create policy identity_photo_broad_read on storage.objects for select to authenticated using(true);
create policy identity_photo_broad_insert on storage.objects for insert to authenticated with check(true);
create policy identity_photo_broad_update on storage.objects for update to authenticated using(true) with check(true);
create policy identity_photo_broad_delete on storage.objects for delete to authenticated using(true);
create policy identity_photo_broad_post_read on public.jobeen_feed_posts for select to authenticated using(true);
select pg_temp.bi_actor('a1111111-1111-4111-8111-111111111111','a1111111-aaaa-4111-8111-111111111111');
set local role authenticated;
insert into storage.objects(bucket_id,name) values
 ('jobeen-private-post-photos','d1111111-1111-4111-8111-111111111111/e1111111-1111-4111-8111-111111111111.jpg'),
 ('jobeen-private-post-photos','d1111111-1111-4111-8111-111111111111/e2222222-2222-4222-8222-222222222222.jpg');
select pg_temp.bi_denied($q$insert into storage.objects(bucket_id,name) values('photo-posts','d1111111-1111-4111-8111-111111111111/e3333333-3333-4333-8333-333333333333.jpg')$q$);
select pg_temp.bi_ok(not exists(select 1 from storage.objects where name like 'd1111111-1111-4111-8111-111111111111/%'),'unpublished company photos not readable even by owner');
select public.jobin_company_publish_post('d1111111-1111-4111-8111-111111111111','e1111111-aaaa-4111-8111-111111111111','Public photo',array['d1111111-1111-4111-8111-111111111111/e1111111-1111-4111-8111-111111111111.jpg'],array['Description'],'public',false,false);
select public.jobin_company_publish_post('d1111111-1111-4111-8111-111111111111','e1111111-aaaa-4111-8111-111111111111','Public photo',array['d1111111-1111-4111-8111-111111111111/e1111111-1111-4111-8111-111111111111.jpg'],array['Description'],'public',false,false);
select public.jobin_company_publish_post('d1111111-1111-4111-8111-111111111111','e2222222-bbbb-4222-8222-222222222222','Followers only',array['d1111111-1111-4111-8111-111111111111/e2222222-2222-4222-8222-222222222222.jpg'],array[]::text[],'private',true,false);
select pg_temp.bi_denied($q$select public.jobin_company_publish_post('d2222222-2222-4222-8222-222222222222','e3333333-cccc-4333-8333-333333333333','Wrong company',array['d1111111-1111-4111-8111-111111111111/e1111111-1111-4111-8111-111111111111.jpg'],array[]::text[],'public',false,false)$q$);
select pg_temp.bi_denied($q$select public.jobin_company_publish_post('d1111111-1111-4111-8111-111111111111','e3333333-cccc-4333-8333-333333333333','Reuse private photo',array['d1111111-1111-4111-8111-111111111111/e2222222-2222-4222-8222-222222222222.jpg'],array[]::text[],'public',false,false)$q$);
select pg_temp.bi_ok((select count(*)=2 from storage.objects where name like 'd1111111-1111-4111-8111-111111111111/%'),'owner sees both published photos');
update storage.objects set name='changed.jpg' where name like 'd1111111-1111-4111-8111-111111111111/%';
delete from storage.objects where name like 'd1111111-1111-4111-8111-111111111111/%';
select pg_temp.bi_ok((select count(*)=2 from storage.objects where name like 'd1111111-1111-4111-8111-111111111111/%'),'published photos immutable');
select pg_temp.bi_actor('b2222222-2222-4222-8222-222222222222','b2222222-bbbb-4222-8222-222222222222');
select pg_temp.bi_ok((select count(*)=1 from storage.objects where name like 'd1111111-1111-4111-8111-111111111111/%'),'nonfollower sees public only');
select pg_temp.bi_ok(not exists(select 1 from public.jobeen_feed_posts where id='e2222222-bbbb-4222-8222-222222222222'),'private row not visible even with broad policy');
select pg_temp.bi_denied($q$insert into storage.objects(bucket_id,name) values('jobeen-private-post-photos','d1111111-1111-4111-8111-111111111111/e3333333-3333-4333-8333-333333333333.jpg')$q$);
-- Exercise the actual authenticated follow path, not a privileged fixture.
insert into public.profile_follows(follower_id,followed_id) values('b2222222-2222-4222-8222-222222222222','d1111111-1111-4111-8111-111111111111');
select pg_temp.bi_ok(exists(select 1 from public.profile_follows where follower_id=auth.uid() and followed_id='d1111111-1111-4111-8111-111111111111'),'human follows canonical company without synthetic auth user');
select pg_temp.bi_denied($q$insert into public.profile_follows(follower_id,followed_id) values('a1111111-1111-4111-8111-111111111111','d2222222-2222-4222-8222-222222222222')$q$);
select pg_temp.bi_ok((select count(*)=2 from storage.objects where name like 'd1111111-1111-4111-8111-111111111111/%'),'follower sees authorized photos');
reset role;
insert into public.blocks(blocker_id,blocked_id) values('b2222222-2222-4222-8222-222222222222','d1111111-1111-4111-8111-111111111111');
set local role authenticated;
select pg_temp.bi_ok(not exists(select 1 from storage.objects where name like 'd1111111-1111-4111-8111-111111111111/%'),'blocked viewer cannot read company photos');
reset role;
delete from public.blocks where blocker_id='b2222222-2222-4222-8222-222222222222' and blocked_id='d1111111-1111-4111-8111-111111111111';
delete from public.profile_follows where follower_id='b2222222-2222-4222-8222-222222222222' and followed_id='d1111111-1111-4111-8111-111111111111';
select pg_temp.bi_actor('a1111111-1111-4111-8111-111111111111','a1111111-aaaa-4111-8111-111111111111');
set local role authenticated;
select public.jobin_company_remove_post('d1111111-1111-4111-8111-111111111111','e1111111-aaaa-4111-8111-111111111111');
select pg_temp.bi_ok((select count(*)=1 from storage.objects where name like 'd1111111-1111-4111-8111-111111111111/%'),'removed post no longer authorizes object');
select public.jobin_company_remove_post('d1111111-1111-4111-8111-111111111111','e2222222-bbbb-4222-8222-222222222222');
reset role;
drop policy identity_photo_broad_read on storage.objects;
drop policy identity_photo_broad_insert on storage.objects;
drop policy identity_photo_broad_update on storage.objects;
drop policy identity_photo_broad_delete on storage.objects;
drop policy identity_photo_broad_post_read on public.jobeen_feed_posts;
