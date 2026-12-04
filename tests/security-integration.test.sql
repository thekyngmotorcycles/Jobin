\set ON_ERROR_STOP on
-- CI ONLY. Run after social-media-ownership and message-jshop-authorization
-- standalone tests, which commit their candidate policies. The remaining
-- candidates are applied together below; all fixtures roll back.
begin;
-- Reproduce hosted legacy schema in disposable CI only.
create table public.jcard_business_details(
 owner_id uuid primary key references public.profiles(id),name text not null,
 opened text not null default '',closed text not null default '',services text[] not null default '{}',
 location text not null default '',updated_at timestamptz not null default now(),
 banner_url text,avatar_url text,category text,email text,phone text,email_secondary text,
 phone_secondary text,phone_label text,phone_secondary_label text,business_handle text unique
);
alter table public.jcard_business_details enable row level security;
grant all on public.jcard_business_details to anon,authenticated;
create policy "Authenticated users can discover active businesses" on public.jcard_business_details for select to authenticated using(length(btrim(name))>0);

-- Synthetic legacy schema and deliberately overlapping policies.
create table public.jcard_employment_history(
 id uuid primary key default gen_random_uuid(),owner_id uuid not null references auth.users(id),client_id text not null,
 company text not null,role text not null,professions text[] not null default '{}',
 from_year integer not null,from_month integer not null,to_year integer,to_month integer,verified_by text,
 updated_at timestamptz not null default now(),unique(owner_id,client_id)
);
create table if not exists public.employment_access_requests(
 id uuid primary key default gen_random_uuid(),owner_id uuid not null,requester_id uuid not null,
 status text not null default 'pending',created_at timestamptz default now(),updated_at timestamptz default now(),
 unique(owner_id,requester_id)
);
alter table public.jcard_employment_history enable row level security;
alter table public.employment_access_requests enable row level security;
grant all on public.jcard_employment_history,public.employment_access_requests to authenticated,anon;
grant update (status) on public.employment_access_requests to authenticated;
create policy "Owner reads employment history" on public.jcard_employment_history for select to authenticated using(owner_id=auth.uid());
create policy "Owner deletes employment history" on public.jcard_employment_history for delete to authenticated using(owner_id=auth.uid());
create policy "Owner inserts employment history" on public.jcard_employment_history for insert to authenticated with check(owner_id=auth.uid() and verified_by is null);
create policy "Owner updates employment history" on public.jcard_employment_history for update to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid() and verified_by is null);
create policy employment_owner_insert on public.jcard_employment_history for insert to authenticated with check(owner_id=auth.uid());
create policy employment_owner_update on public.jcard_employment_history for update to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
drop policy if exists employment_requests_read on public.employment_access_requests;
create policy employment_requests_read on public.employment_access_requests for select to authenticated using(owner_id=auth.uid() or requester_id=auth.uid());
drop policy if exists employment_requests_owner_update on public.employment_access_requests;
create policy employment_requests_owner_update on public.employment_access_requests for update to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());

-- Hosted table is missing from versioned migrations. Reproduce catalog shape only in CI.
create table public.jobin_employer_links(
 id uuid primary key default gen_random_uuid(),
 worker_id uuid not null references public.profiles(id) on delete cascade,
 company_id uuid not null references public.organizations(profile_id) on delete cascade,
 status text not null default 'pending' check(status in ('pending','approved','rejected','withdrawn','ended')),
 requested_at timestamptz not null default now(),decided_at timestamptz,ended_at timestamptz
);
create unique index jobin_one_approved_employer on public.jobin_employer_links(worker_id) where status='approved';
create unique index jobin_one_pending_employer on public.jobin_employer_links(worker_id) where status='pending';
create unique index jobin_one_active_pair on public.jobin_employer_links(worker_id,company_id) where status in ('pending','approved');
alter table public.jobin_employer_links enable row level security;
-- Deliberately simulate legacy grants as defense-in-depth, not as a hosted finding.
grant all on public.jobin_employer_links to authenticated,anon;
grant update(status) on public.jobin_employer_links to authenticated;

-- Reproduce the hosted purpose-specific preferences and old login-contact RPC.
create table public.jcard_contact_preferences(owner_id uuid primary key references auth.users(id),
 show_email boolean not null default false,show_phone boolean not null default false,updated_at timestamptz default now());
alter table public.jcard_contact_preferences enable row level security;
grant select,insert,update on public.jcard_contact_preferences to authenticated;
create policy fixture_contact_preferences on public.jcard_contact_preferences for all to authenticated using(owner_id=auth.uid()) with check(owner_id=auth.uid());
create function public.jcard_public_contact(target uuid) returns jsonb language sql security definer set search_path='' as $legacy_contact$ select jsonb_build_object('email',u.email,'phone',u.phone) from auth.users u where u.id=target $legacy_contact$;
grant execute on function public.jcard_public_contact(uuid) to anon,authenticated;

-- CI baseline lacks hosted ranking RPC; equivalent authorization/limit fixture.
create or replace function public.jobin_find_professionals(p_query text default '',p_city text default '',p_profession text default '',p_specialty text default '',p_limit integer default 30)
returns jsonb language sql stable security definer set search_path='' as $rank_fixture$
 select coalesce(jsonb_agg(to_jsonb(x)),'[]'::jsonb) from (
  select p.id,p.display_name as name from public.profiles p where p.deactivated_at is null
  AND NOT private.is_blocked(p.id,auth.uid())
  order by p.display_name,p.id limit p_limit
 ) x
$rank_fixture$;

\ir ../supabase/security-review/business-card-projection.sql
\ir ../supabase/security-review/business-card-privacy.sql
\ir ../supabase/security-review/saved-jcard-visibility.sql
\ir ../supabase/security-review/jcard-wallet-private-organization.sql
\ir ../supabase/security-review/personal-jcard-visibility.sql
\ir ../supabase/security-review/jcard-wallet-w3.sql
\ir ../supabase/security-review/jcard-wallet-hybrid-preview.sql
\ir ../supabase/security-review/jcard-background-publication.sql
\ir ../supabase/security-review/jcard-paper-backgrounds.sql
\ir ../supabase/security-review/jcard-wallet-delta.sql
\ir ../supabase/security-review/jcard-wallet-retention.sql
\ir ../supabase/security-review/account-search-privacy.sql
\ir ../supabase/security-review/map-presence-privacy.sql
\ir ../supabase/security-review/jshop-location-privacy.sql
\ir ../supabase/security-review/employment-privacy.sql
\ir ../supabase/security-review/employment-private-contact.sql
\ir ../supabase/security-review/company-verification-privacy.sql
\ir ../supabase/security-review/employer-links-authorization.sql
\ir ../supabase/security-review/social-audience-privacy.sql
\ir ../supabase/security-review/work-media-privacy.sql
\ir ../supabase/security-review/studio-review-privacy.sql
\ir ../supabase/security-review/active-content-boundary.sql

create function pg_temp.combined_assert(ok boolean,label text) returns void language plpgsql as $assert$
begin if not coalesce(ok,false) then raise exception 'COMBINED SECURITY: %',label; end if; end
$assert$;
create function pg_temp.combined_deny(statement text) returns void language plpgsql as $assert$
begin
 begin execute statement;raise exception 'Unexpectedly allowed: %',statement;
 exception when insufficient_privilege then null;end;
end
$assert$;

-- Prove this is the complete configuration rather than silently running
-- without the two preceding committed candidates.
select pg_temp.combined_assert(exists(select 1 from pg_policies where schemaname='public' and tablename='jobeen_direct_messages' and policyname='Direct message exact participants guard'),'message boundary installed');
select pg_temp.combined_assert(exists(select 1 from pg_policies where schemaname='public' and tablename='jobeen_feed_posts' and policyname='feed media ownership guard insert'),'media ownership installed');

insert into auth.users(id,raw_user_meta_data) values
 ('a1111111-1111-4111-8111-111111111111','{"display_name":"Combined A","account_type":"personal","profession_code":"electricista"}'),
 ('b2222222-2222-4222-8222-222222222222','{"display_name":"Combined B","account_type":"company"}'),
 ('c3333333-3333-4333-8333-333333333333','{"display_name":"Combined C","account_type":"personal"}');
insert into public.jcard_business_details(owner_id,name,business_handle,email,phone) values
 ('a1111111-1111-4111-8111-111111111111','Combined HVAC','combined_hvac','a@fixture.invalid','123');
insert into public.jcard_visibility(owner_id,personal_enabled,business_enabled,business_show_email,business_show_phone)
 values('a1111111-1111-4111-8111-111111111111',true,true,false,false);
insert into public.jcard_employment_history(owner_id,client_id,company,role,from_year,from_month)
 values('a1111111-1111-4111-8111-111111111111','combined','Combined employer','Electricista',2020,1);
insert into public.jobeen_employment_private_contact(owner_id,client_id,address,contact)
 values('a1111111-1111-4111-8111-111111111111','combined','private fixture','private fixture');
insert into public.employment_access_requests(owner_id,requester_id,status)
 values('a1111111-1111-4111-8111-111111111111','b2222222-2222-4222-8222-222222222222','approved');
insert into public.jobeen_contact_requests(requester_id,recipient_id,status)
 values('a1111111-1111-4111-8111-111111111111','b2222222-2222-4222-8222-222222222222','accepted');
insert into public.profile_follows(follower_id,followed_id)
 values('b2222222-2222-4222-8222-222222222222','a1111111-1111-4111-8111-111111111111');
insert into storage.objects(bucket_id,name) values
 ('jobeen-private-post-photos','a1111111-1111-4111-8111-111111111111/combined.jpg'),
 ('jobeen-post-draft-photos','a1111111-1111-4111-8111-111111111111/combined-draft.jpg');
insert into public.jobeen_feed_posts(author_id,body,kind,photo_paths,audience,audience_followers,photo_bucket)
 values('a1111111-1111-4111-8111-111111111111','combined private post','photos',array['a1111111-1111-4111-8111-111111111111/combined.jpg'],'private',true,'jobeen-private-post-photos');


-- Published appearance follows the exact face authorization; all catalog IDs allowed in dev.
select pg_temp.combined_assert(not has_table_privilege('anon','public.jobeen_jcard_backgrounds','SELECT'),'anonymous appearance denied');
set local role authenticated;
select set_config('request.jwt.claim.sub','a1111111-1111-4111-8111-111111111111',true);
insert into public.jobeen_jcard_backgrounds(owner_id,card_side,background_id) values
(auth.uid(),'personal','finish-black-titanium'),(auth.uid(),'business','classic-navy');
select public.jobeen_publish_jcard_background(auth.uid(),'personal','finish-silver-royal');
select pg_temp.combined_assert((select background_id='finish-silver-royal' from public.jobeen_jcard_backgrounds where owner_id=auth.uid() and card_side='personal'),'atomic publish replaces only selected face');
select public.jobeen_publish_jcard_background(auth.uid(),'personal','paper-light');
select public.jobeen_publish_jcard_background(auth.uid(),'business','paper-dark');
select pg_temp.combined_assert((select count(*)=2 from public.jobeen_jcard_backgrounds where owner_id=auth.uid() and background_id in ('paper-light','paper-dark')),'both paper backgrounds are publishable');
select public.jobeen_publish_jcard_background(auth.uid(),'business','classic-navy');
select pg_temp.combined_assert((select background_id='classic-navy' from public.jobeen_jcard_backgrounds where owner_id=auth.uid() and card_side='business'),'old style ID retained');
-- Extend the real published catalog while old styles are already stored.
reset role;
\ir ../supabase/security-review/jcard-material-backgrounds.sql
\ir ../supabase/security-review/jcard-material-engine.sql
set local role authenticated;
select set_config('request.jwt.claim.sub','a1111111-1111-4111-8111-111111111111',true);
select pg_temp.combined_assert((select background_id='classic-navy' from public.jobeen_jcard_backgrounds where owner_id=auth.uid() and card_side='business'),'existing legacy selection survives material extension');
do $material$
declare material text;
begin
 foreach material in array array['paper-sand','paper-slate','paper-linen','paper-kraft','plastic-frost-clear','plastic-gloss-white','plastic-smoke-black','plastic-satin-blue','plastic-brushed-polymer','metal-brushed-silver','metal-graphite','metal-titanium-gold','metal-black-satin','metal-gunmetal-edge'] loop
  perform public.jobeen_publish_jcard_background(auth.uid(),'personal',material);
  if not exists(select 1 from public.jobeen_jcard_backgrounds where owner_id=auth.uid() and card_side='personal' and background_id=material) then
   raise exception 'Material did not publish: %',material;
  end if;
  if not exists(select 1 from public.jobeen_jcard_backgrounds where owner_id=auth.uid() and card_side='business' and background_id='classic-navy') then
   raise exception 'Material publication modified the other face';
  end if;
 end loop;
 begin
  perform public.jobeen_publish_jcard_background(auth.uid(),'personal','unknown-material');
  raise exception 'Unknown material unexpectedly accepted';
 exception when check_violation then null; end;
end $material$;
select pg_temp.combined_assert((select background_id='metal-gunmetal-edge' from public.jobeen_jcard_backgrounds where owner_id=auth.uid() and card_side='personal'),'invalid material cannot overwrite last valid selection');
reset role;
\ir ../supabase/security-review/jcard-metal-refinement.sql
-- The hosted business rating view has this public aggregate shape. Use a synthetic row in CI.
create view public.jcard_business_ratings as
 select '72222222-2222-4222-8222-222222222222'::uuid as business_owner_id,4.5::numeric as average_rating,9::integer as review_count;
grant select on public.jcard_business_ratings to authenticated;
\ir ../supabase/security-review/jcard-engraving-reviews.sql
set local role authenticated;
select set_config('request.jwt.claim.sub','a1111111-1111-4111-8111-111111111111',true);
select pg_temp.combined_assert((select background_id='metal-gunmetal-edge' from public.jobeen_jcard_backgrounds where owner_id=auth.uid() and card_side='personal'),'retired Gunmetal survives adding new metals');
select public.jobeen_publish_jcard_background(auth.uid(),'business','metal-brushed-copper');
select pg_temp.combined_assert((select background_id='metal-brushed-copper' from public.jobeen_jcard_backgrounds where owner_id=auth.uid() and card_side='business'),'Copper publishes for the owner');
select public.jobeen_publish_jcard_background(auth.uid(),'business','metal-rose-gold');
select pg_temp.combined_assert((select background_id='metal-rose-gold' from public.jobeen_jcard_backgrounds where owner_id=auth.uid() and card_side='business'),'Rose Gold publishes for the owner');
select public.jobeen_publish_jcard_background(auth.uid(),'business','classic-navy');



reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','b2222222-2222-4222-8222-222222222222',true);
select pg_temp.combined_assert((select count(*)=2 from public.jobeen_jcard_backgrounds where owner_id='a1111111-1111-4111-8111-111111111111'),'visitor reads only published styles');
with changed as (update public.jobeen_jcard_backgrounds set background_id='original' where owner_id='a1111111-1111-4111-8111-111111111111' returning owner_id)
select pg_temp.combined_assert((select count(*)=0 from changed),'visitor cannot edit appearance');
select pg_temp.combined_assert((select background_id='metal-gunmetal-edge' from public.jobeen_jcard_backgrounds where owner_id='a1111111-1111-4111-8111-111111111111' and card_side='personal'),'visitor sees authorized new material unchanged');
select pg_temp.combined_deny($q$select public.jobeen_publish_jcard_background('a1111111-1111-4111-8111-111111111111','personal','paper-linen')$q$);
select pg_temp.combined_deny($q$insert into public.jobeen_jcard_backgrounds(owner_id,card_side,background_id) values('c3333333-3333-4333-8333-333333333333','personal','original')$q$);
reset role;
update public.jcard_visibility set personal_enabled=false where owner_id='a1111111-1111-4111-8111-111111111111';
set local role authenticated;
select set_config('request.jwt.claim.sub','b2222222-2222-4222-8222-222222222222',true);
select pg_temp.combined_assert((select count(*)=1 from public.jobeen_jcard_backgrounds where owner_id='a1111111-1111-4111-8111-111111111111' and card_side='business'),'business style remains visible');
select pg_temp.combined_assert(not exists(select 1 from public.jobeen_jcard_backgrounds where owner_id='a1111111-1111-4111-8111-111111111111' and card_side='personal'),'hidden face style denied');
reset role;
update public.jcard_visibility set personal_enabled=true where owner_id='a1111111-1111-4111-8111-111111111111';

set local role authenticated;
select set_config('request.jwt.claim.sub','b2222222-2222-4222-8222-222222222222',true);
select pg_temp.combined_assert(not exists(select 1 from public.jcard_business_details where owner_id='a1111111-1111-4111-8111-111111111111'),'raw business hidden from accepted contact');
select pg_temp.combined_assert((select email is null and phone is null from public.jobeen_public_business_cards where business_handle='combined_hvac'),'masked public business remains available');
select pg_temp.combined_assert(exists(select 1 from public.read_approved_employment('a1111111-1111-4111-8111-111111111111')),'approved CV still works');
select pg_temp.combined_assert(not exists(select 1 from public.jobeen_employment_private_contact),'CV approval does not expose private address or contact');
select pg_temp.combined_assert(exists(select 1 from storage.objects where name like '%/combined.jpg'),'follower gets explicitly shared picture');
select pg_temp.combined_assert(not exists(select 1 from storage.objects where name like '%/combined-draft.jpg'),'accepted contact and follower cannot read draft');
insert into public.jobeen_direct_messages(sender_id,recipient_id,body)
 values(auth.uid(),'a1111111-1111-4111-8111-111111111111','combined authorized contact');
select pg_temp.combined_assert(exists(select 1 from public.jobeen_direct_messages where body='combined authorized contact'),'accepted contact can send direct message');

select set_config('request.jwt.claim.sub','c3333333-3333-4333-8333-333333333333',true);
select pg_temp.combined_assert(not exists(select 1 from public.read_approved_employment('a1111111-1111-4111-8111-111111111111')),'unrelated account cannot read CV');
select pg_temp.combined_assert(not exists(select 1 from public.jobeen_direct_messages where body='combined authorized contact'),'unrelated account cannot read direct message');
select pg_temp.combined_assert(not exists(select 1 from storage.objects where name like '%/combined.jpg' or name like '%/combined-draft.jpg'),'unrelated account cannot read either file');
select pg_temp.combined_deny($q$insert into public.jobeen_direct_messages(sender_id,recipient_id,body) values(auth.uid(),'a1111111-1111-4111-8111-111111111111','unauthorized')$q$);

select set_config('request.jwt.claim.sub','a1111111-1111-4111-8111-111111111111',true);
select pg_temp.combined_assert(exists(select 1 from public.jobeen_employment_private_contact where owner_id=auth.uid()),'owner still accesses own private contact');
select pg_temp.combined_assert(exists(select 1 from storage.objects where name like '%/combined-draft.jpg'),'owner still accesses own draft');
insert into public.blocks(blocker_id,blocked_id) values(auth.uid(),'b2222222-2222-4222-8222-222222222222');

select set_config('request.jwt.claim.sub','b2222222-2222-4222-8222-222222222222',true);
select pg_temp.combined_assert(not exists(select 1 from public.read_approved_employment('a1111111-1111-4111-8111-111111111111')),'block overrides CV consent');
select pg_temp.combined_assert(not exists(select 1 from public.jobeen_public_business_cards where business_handle='combined_hvac'),'block overrides public business');
select pg_temp.combined_assert(not exists(select 1 from storage.objects where name like '%/combined.jpg'),'block overrides follower photo consent');
select pg_temp.combined_deny($q$insert into public.jobeen_direct_messages(sender_id,recipient_id,body) values(auth.uid(),'a1111111-1111-4111-8111-111111111111','blocked')$q$);

select set_config('request.jwt.claim.sub','',true);
select pg_temp.combined_assert(not exists(select 1 from public.jobeen_public_business_cards),'missing identity cannot discover business');
select pg_temp.combined_assert(not exists(select 1 from public.jobeen_employment_private_contact),'missing identity cannot access history contact');
select pg_temp.combined_assert(public.jobin_work_studio_link(gen_random_uuid()) is null,'missing identity cannot access studio');
reset role;
select pg_temp.combined_assert(not has_function_privilege('anon','public.jobin_work_studio_link(uuid)','EXECUTE'),'anonymous studio RPC revoked');
select pg_temp.combined_assert(not has_function_privilege('anon','public.jobin_moderation_review_artifact(uuid)','EXECUTE'),'anonymous review RPC revoked');
select pg_temp.combined_assert(not has_column_privilege('authenticated','public.work_media','playback_url','SELECT'),'raw playback URL remains unavailable');
select pg_temp.combined_assert(not has_table_privilege('authenticated','public.jobin_employer_links','SELECT'),'employer table remains private');

-- Active-account and marketplace rules are evaluated alongside both previous
-- groups, not just on the standalone legacy schema.
select set_config('request.jwt.claim.sub','',true);
insert into public.jshop_seller_locations(seller_id,city,label,location_lat,location_lon)
 values('a1111111-1111-4111-8111-111111111111','Test City','Test City',10,20);
insert into public.jshop_listings(id,seller_id,title,description,category,item_condition,price,currency,location,location_lat,location_lon,photo_paths)
 values('f1111111-1111-4111-8111-111111111111','a1111111-1111-4111-8111-111111111111','Fixture tool','Test description','Herramientas','Nuevo',10,'USD','Test City',10,20,array['a1111111-1111-4111-8111-111111111111/listing.jpg']);
insert into public.jobeen_feed_posts(author_id,body,kind)
 values('c3333333-3333-4333-8333-333333333333','combined shared forum','text');
insert into public.jobeen_feed_comments(post_id,author_id,body)
 select id,'b2222222-2222-4222-8222-222222222222','combined blocked comment' from public.jobeen_feed_posts where body='combined shared forum';
insert into public.jobeen_feed_likes(post_id,profile_id)
 select id,'b2222222-2222-4222-8222-222222222222' from public.jobeen_feed_posts where body='combined shared forum';

set local role authenticated;
select set_config('request.jwt.claim.sub','b2222222-2222-4222-8222-222222222222',true);
select pg_temp.combined_assert(not exists(select 1 from public.jshop_listings where id='f1111111-1111-4111-8111-111111111111'),'blocked viewer cannot read listing directly');
select pg_temp.combined_assert(not exists(select 1 from public.jshop_listings_within_area(10,20,10,150) where id='f1111111-1111-4111-8111-111111111111'),'blocked viewer cannot discover listing by radius');
select set_config('request.jwt.claim.sub','c3333333-3333-4333-8333-333333333333',true);
select pg_temp.combined_assert(exists(select 1 from public.jshop_listings where id='f1111111-1111-4111-8111-111111111111'),'unblocked active viewer can read listing');
insert into public.jshop_favorites(user_id,listing_id) values(auth.uid(),'f1111111-1111-4111-8111-111111111111');
select pg_temp.combined_assert(exists(select 1 from public.jobeen_feed_comments where body='combined blocked comment'),'unblocked forum reader sees comment');
select set_config('request.jwt.claim.sub','a1111111-1111-4111-8111-111111111111',true);
select pg_temp.combined_assert(not exists(select 1 from public.jshop_favorites),'seller cannot read another user favorites');
select pg_temp.combined_assert(not exists(select 1 from public.jobeen_feed_comments where body='combined blocked comment'),'blocked comment hidden even on third party post');
select pg_temp.combined_assert(not exists(select 1 from public.jobeen_feed_likes),'blocked like hidden even on third party post');
select pg_temp.combined_deny($q$update public.jshop_listings set title='Bypassed edit' where id='f1111111-1111-4111-8111-111111111111'$q$);
update public.jshop_listings set status='paused' where id='f1111111-1111-4111-8111-111111111111';
select pg_temp.combined_assert(exists(select 1 from public.jshop_listings where id='f1111111-1111-4111-8111-111111111111' and status='paused'),'owner can still pause listing');
update public.jobeen_feed_posts set removed_at=now() where body='combined private post';
select pg_temp.combined_assert(exists(select 1 from public.jobeen_feed_posts where body='combined private post' and removed_at is not null),'owner can soft delete a post');
update public.jobeen_feed_posts set removed_at=null where body='combined private post';
select pg_temp.combined_assert(exists(select 1 from public.jobeen_feed_posts where body='combined private post' and removed_at is not null),'direct update cannot resurrect post');
reset role;
update public.profiles set deactivated_at=now() where id='a1111111-1111-4111-8111-111111111111';
set local role authenticated;
select pg_temp.combined_assert(not exists(select 1 from public.jobeen_feed_posts),'deactivated authenticated account cannot read feed');
select pg_temp.combined_assert(not exists(select 1 from public.jshop_listings),'deactivated authenticated account cannot read own listings');
select pg_temp.combined_assert(not exists(select 1 from storage.objects where name like '%/combined-draft.jpg'),'deactivated account cannot request private draft media');
select pg_temp.combined_deny($q$insert into public.jobeen_feed_posts(author_id,body,kind) values(auth.uid(),'inactive post','text')$q$);
reset role;
select pg_temp.combined_assert(not has_table_privilege('anon','public.jshop_listings','SELECT'),'anonymous listing table access withdrawn');

-- Wallet W2: synthetic identities only, all writes roll back.
insert into auth.users(id,raw_user_meta_data) values
 ('71111111-1111-4111-8111-111111111111','{"display_name":"Wallet saver"}'),
 ('72222222-2222-4222-8222-222222222222','{"display_name":"Wallet target"}'),
 ('73333333-3333-4333-8333-333333333333','{"display_name":"Wallet other"}');
insert into public.jcard_business_details(owner_id,name,business_handle,avatar_url) values('72222222-2222-4222-8222-222222222222','Wallet test business','wallet_test_business','https://fixture.invalid/logo.jpg');
update public.profiles set avatar_path='72222222-2222-4222-8222-222222222222/portrait.jpg' where id='72222222-2222-4222-8222-222222222222';
set local role authenticated;
select set_config('request.jwt.claim.sub','71111111-1111-4111-8111-111111111111',true);
insert into public.jobeen_saved_jcards(saver_id,target_id,card_side) values(auth.uid(),'72222222-2222-4222-8222-222222222222','personal'),(auth.uid(),'72222222-2222-4222-8222-222222222222','business');
update public.jobeen_saved_jcards set wallet_note='private note A',wallet_groups=array['Casa'],wallet_tags=array['Confianza'] where card_side='personal';
select pg_temp.combined_assert((select wallet_note='private note A' from public.jobeen_saved_jcards where card_side='personal'),'owner edits private organization');
select pg_temp.combined_assert(public.jobeen_wallet_record_open('72222222-2222-4222-8222-222222222222','personal'),'public card opening counted');
select pg_temp.combined_assert((select wallet_open_count=1 and wallet_last_opened is not null from public.jobeen_saved_jcards where card_side='personal'),'one explicit opening recorded');
select pg_temp.combined_deny($q$update public.jobeen_saved_jcards set wallet_open_count=100$q$);
select pg_temp.combined_assert(public.jobeen_wallet_move('72222222-2222-4222-8222-222222222222','personal',-1),'atomic swap of distinct faces');
select pg_temp.combined_assert((select wallet_rank=0 from public.jobeen_saved_jcards where card_side='personal'),'manual order persisted');
-- W3-C/D: declared status is opt-in, contact actions are freshly masked and side-scoped.
select pg_temp.combined_assert((select work_status is null from public.jobeen_saved_jcard_previews_v2() where target_id='72222222-2222-4222-8222-222222222222' and card_side='personal'),'W3 default availability is not shared');
select pg_temp.combined_assert(public.jobeen_wallet_contact_action('72222222-2222-4222-8222-222222222222','personal','email') is null,'W3 default personal email denied');
select pg_temp.combined_assert(public.jobeen_wallet_contact_action('72222222-2222-4222-8222-222222222222','business','phone') is null,'W3 default business phone denied');
select pg_temp.combined_assert(public.jobeen_wallet_contact_action('72222222-2222-4222-8222-222222222222','personal','message') = '{"allowed":true}'::jsonb,'W3 message navigation only');
select set_config('request.jwt.claim.sub','72222222-2222-4222-8222-222222222222',true);
select pg_temp.combined_assert(not public.jobeen_wallet_availability_preference(),'W3 owner starts opted out');
select pg_temp.combined_assert(public.jobeen_wallet_set_availability_preference(true),'W3 explicit opt in');
select pg_temp.combined_assert(public.jobeen_wallet_availability_preference(),'W3 consent persisted for owner');
insert into public.jcard_personal_contacts(owner_id,email_primary,phone_primary) values(auth.uid(),'wallet@fixture.invalid','5551000');
insert into public.jcard_contact_preferences(owner_id,show_email,show_phone) values(auth.uid(),true,false);
update public.jcard_business_details set phone='5552000',email='business@fixture.invalid' where owner_id=auth.uid();
insert into public.jcard_visibility(owner_id,personal_enabled,business_enabled,business_show_email,business_show_phone) values(auth.uid(),true,true,false,true);
select set_config('request.jwt.claim.sub','71111111-1111-4111-8111-111111111111',true);
select pg_temp.combined_assert(not public.jobeen_wallet_availability_preference(),'W3 saver cannot read target consent preference directly');
select pg_temp.combined_assert((select work_status in ('AVAILABLE','ACTIVE') from public.jobeen_saved_jcard_previews_v2() where target_id='72222222-2222-4222-8222-222222222222' and card_side='personal'),'W3 consented declared status');
select pg_temp.combined_assert((select work_status is null from public.jobeen_saved_jcard_previews_v2() where card_side='business'),'W3 no personal status on business side');
select pg_temp.combined_assert(public.jobeen_wallet_contact_action('72222222-2222-4222-8222-222222222222','personal','email')->>'value'='wallet@fixture.invalid','W3 published personal email');
select pg_temp.combined_assert(public.jobeen_wallet_contact_action('72222222-2222-4222-8222-222222222222','personal','phone') is null,'W3 personal phone stays hidden');
select pg_temp.combined_assert(public.jobeen_wallet_contact_action('72222222-2222-4222-8222-222222222222','business','phone')->>'value'='5552000','W3 public business phone');
select pg_temp.combined_assert(public.jobeen_wallet_contact_action('72222222-2222-4222-8222-222222222222','business','email') is null,'W3 business email independent');
select pg_temp.combined_assert(not exists(select 1 from public.jobeen_saved_jcard_previews_v2() v where to_jsonb(v)::text like '%fixture.invalid%' or to_jsonb(v)::text like '%5552000%'),'W3 no contact values in previews');
select set_config('request.jwt.claim.sub','73333333-3333-4333-8333-333333333333',true);
select pg_temp.combined_assert(public.jobeen_wallet_contact_action('72222222-2222-4222-8222-222222222222','personal','email') is null,'W3 contact requires own saved reference');
select pg_temp.combined_deny($q$select * from jobeen_private.wallet_availability_consent$q$);
select set_config('request.jwt.claim.sub','72222222-2222-4222-8222-222222222222',true);
select pg_temp.combined_assert(public.jobeen_wallet_set_availability_preference(false),'W3 revoke status sharing');
update public.jcard_contact_preferences set show_email=false where owner_id=auth.uid();
select set_config('request.jwt.claim.sub','71111111-1111-4111-8111-111111111111',true);
select pg_temp.combined_assert((select work_status is null from public.jobeen_saved_jcard_previews_v2() where target_id='72222222-2222-4222-8222-222222222222' and card_side='personal'),'W3 revocation takes effect on fresh preview');
select pg_temp.combined_assert(public.jobeen_wallet_contact_action('72222222-2222-4222-8222-222222222222','personal','email') is null,'W3 revoked email denied on action');

-- W3: one atomic multi-position move, stale snapshot and independent faces.
reset role;
insert into public.person_professions(worker_id,profession_code,training_status,primary_profession)
values('72222222-2222-4222-8222-222222222222','tecnico_hvac_aire_acondicionado','graduado',true);
set local role authenticated;
select set_config('request.jwt.claim.sub','71111111-1111-4111-8111-111111111111',true);
insert into public.jobeen_saved_jcards(saver_id,target_id,card_side) values(auth.uid(),'73333333-3333-4333-8333-333333333333','personal');
select pg_temp.combined_assert((select profession_code='tecnico_hvac_aire_acondicionado' and category_code='climate' from public.jobeen_saved_jcard_previews_v2() where target_id='72222222-2222-4222-8222-222222222222' and card_side='personal'),'W3 public primary profession');
select pg_temp.combined_assert((select avatar_ref='72222222-2222-4222-8222-222222222222/portrait.jpg' from public.jobeen_saved_jcard_previews_v3() where target_id='72222222-2222-4222-8222-222222222222' and card_side='personal'),'W3.1 public portrait');
select pg_temp.combined_assert((select avatar_ref='https://fixture.invalid/logo.jpg' from public.jobeen_saved_jcard_previews_v3() where card_side='business'),'W3.1 public business logo independent');
select pg_temp.combined_assert((select wallet_note='private note A' and wallet_groups=array['Casa'] and wallet_tags=array['Confianza'] from public.jobeen_saved_jcard_previews_v3() where target_id='72222222-2222-4222-8222-222222222222' and card_side='personal'),'W3.1 single batch returns own organization');
select pg_temp.combined_assert((select wallet_note='' and cardinality(wallet_groups)=0 and cardinality(wallet_tags)=0 from public.jobeen_saved_jcard_previews_v3() where target_id='73333333-3333-4333-8333-333333333333' and card_side='personal'),'W3.1 second personal reference does not inherit organization');
select pg_temp.combined_assert((select count(*)=3 and count(distinct (target_id,card_side))=3 from public.jobeen_saved_jcard_previews_v3()),'W3.1 batch preserves distinct references without duplicate rows');
-- Style follows the saved face; review visibility never changes the underlying aggregate.
select pg_temp.combined_assert((select business_review_count is null and business_review_rating is null
 from public.jobeen_saved_jcard_previews_v5() where card_side='business'),'reviews start hidden in Wallet');
select set_config('test.engraving_known',(select jsonb_object_agg(e->>'key',e->>'version')::text from jsonb_array_elements(public.jobeen_saved_jcard_delta('{}')) e),true);
select pg_temp.combined_deny($q$select public.jobeen_publish_jcard_appearance('72222222-2222-4222-8222-222222222222','business','metal-brushed-silver','a2')$q$);
select set_config('request.jwt.claim.sub','72222222-2222-4222-8222-222222222222',true);
select public.jobeen_publish_jcard_appearance(auth.uid(),'business','metal-brushed-silver','a2');
select public.jobeen_publish_jcard_background(auth.uid(),'business','metal-rose-gold');
select pg_temp.combined_assert((select engraving_id='a2' and background_id='metal-rose-gold' from public.jobeen_jcard_backgrounds
 where owner_id=auth.uid() and card_side='business'),'old material publisher preserves engraving');
update public.jcard_visibility set business_show_reviews=true where owner_id=auth.uid();
select set_config('request.jwt.claim.sub','71111111-1111-4111-8111-111111111111',true);
select pg_temp.combined_assert((select engraving_id='a2' and background_id='metal-rose-gold' and business_review_count=9 and business_review_rating=4.5
 from public.jobeen_saved_jcard_previews_v5() where card_side='business'),'Wallet shows only the published business style and opted-in reviews');
select pg_temp.combined_assert((select e->'row'->>'engraving_id'='a2' from jsonb_array_elements(public.jobeen_saved_jcard_delta(current_setting('test.engraving_known')::jsonb)) e
 where e->>'key'='72222222-2222-4222-8222-222222222222:business'),'engraving changes invalidate the Wallet row version');
select set_config('request.jwt.claim.sub','72222222-2222-4222-8222-222222222222',true);
update public.jcard_visibility set business_show_reviews=false where owner_id=auth.uid();
select public.jobeen_publish_jcard_appearance(auth.uid(),'business','metal-rose-gold','none');
select set_config('request.jwt.claim.sub','71111111-1111-4111-8111-111111111111',true);
select pg_temp.combined_assert((select engraving_id='none' and business_review_count is null and business_review_rating is null
 from public.jobeen_saved_jcard_previews_v5() where card_side='business'),'owner can remove engraving and hide reviews without losing ratings');
select set_config('test.wallet_known',(select jsonb_object_agg(e->>'key',e->>'version')::text from jsonb_array_elements(public.jobeen_saved_jcard_delta('{}')) e),true);
select pg_temp.combined_assert(jsonb_array_length(public.jobeen_saved_jcard_delta('{}'))=3,'delta cold returns all authorized rows');
select pg_temp.combined_assert(not exists(select 1 from jsonb_array_elements(public.jobeen_saved_jcard_delta(current_setting('test.wallet_known')::jsonb)) e where e ? 'row'),'unchanged delta returns versions only');
update public.jobeen_saved_jcards set wallet_note='changed' where card_side='personal' and target_id='72222222-2222-4222-8222-222222222222';
select pg_temp.combined_assert((select count(*)=1 from jsonb_array_elements(public.jobeen_saved_jcard_delta(current_setting('test.wallet_known')::jsonb)) e where e ? 'row'),'only changed card returned');
update public.jobeen_saved_jcards set wallet_note='private note A' where card_side='personal' and target_id='72222222-2222-4222-8222-222222222222';
select pg_temp.combined_assert((select profession_code is null from public.jobeen_saved_jcard_previews_v2() where card_side='business'),'W3 business does not expose personal profession');
select set_config('test.wallet_version',public.jobeen_wallet_order_snapshot()->>'version',true);
select pg_temp.combined_assert((public.jobeen_wallet_order_snapshot()->>'total')::int=3,'W3 snapshot counts only own collection');
select pg_temp.combined_assert(public.jobeen_wallet_move_to('72222222-2222-4222-8222-222222222222','personal','73333333-3333-4333-8333-333333333333','personal',true,current_setting('test.wallet_version')),'W3 atomic move across positions');
select pg_temp.combined_assert((select wallet_rank=2 from public.jobeen_saved_jcards where target_id='72222222-2222-4222-8222-222222222222' and card_side='personal'),'W3 target rank persisted');
select pg_temp.combined_assert(not public.jobeen_wallet_move_to('72222222-2222-4222-8222-222222222222','personal','72222222-2222-4222-8222-222222222222','business',false,current_setting('test.wallet_version')),'W3 stale snapshot rejected');
select pg_temp.combined_deny($q$update public.jobeen_saved_jcards set wallet_rank=100$q$);
select set_config('request.jwt.claim.sub','73333333-3333-4333-8333-333333333333',true);
select pg_temp.combined_assert((public.jobeen_wallet_order_snapshot()->>'total')::int=0,'W3 foreign collection inaccessible');
select pg_temp.combined_assert(not public.jobeen_wallet_move_to('72222222-2222-4222-8222-222222222222','personal','72222222-2222-4222-8222-222222222222','business',false,public.jobeen_wallet_order_snapshot()->>'version'),'W3 foreign move denied');
select pg_temp.combined_assert(not exists(select 1 from public.jobeen_saved_jcard_previews_v2()),'W3 no foreign previews');
select pg_temp.combined_assert(not exists(select 1 from public.jobeen_saved_jcard_previews_v3()),'W3.1 foreign preview denied');
select pg_temp.combined_assert(public.jobeen_saved_jcard_delta(current_setting('test.wallet_known')::jsonb)='[]'::jsonb,'foreign known versions cannot grant access');
select set_config('request.jwt.claim.sub','71111111-1111-4111-8111-111111111111',true);
delete from public.jobeen_saved_jcards where target_id='73333333-3333-4333-8333-333333333333';
select set_config('request.jwt.claim.sub','73333333-3333-4333-8333-333333333333',true);
select pg_temp.combined_assert(not exists(select 1 from public.jobeen_saved_jcards),'foreign notes and collection inaccessible');
update public.jobeen_saved_jcards set wallet_note='foreign';
select pg_temp.combined_assert(not public.jobeen_wallet_record_open('72222222-2222-4222-8222-222222222222','personal'),'foreign collection cannot record open');
select pg_temp.combined_assert(not public.jobeen_wallet_move('72222222-2222-4222-8222-222222222222','personal',1),'foreign collection cannot reorder');
select set_config('request.jwt.claim.sub','72222222-2222-4222-8222-222222222222',true);
select pg_temp.combined_assert(not exists(select 1 from public.jobeen_saved_jcards),'card subject cannot read saver notes');
update public.jcard_visibility set personal_enabled=false,business_enabled=true where owner_id=auth.uid();
select set_config('request.jwt.claim.sub','71111111-1111-4111-8111-111111111111',true);
select pg_temp.combined_assert(not public.jobeen_wallet_record_open('72222222-2222-4222-8222-222222222222','personal'),'hidden face cannot be opened or counted');
select pg_temp.combined_assert((select not available and title='JCard no disponible' from public.jobeen_saved_jcard_previews() where card_side='personal'),'hidden public identity revoked');
select pg_temp.combined_assert((select not available and profession_code is null and profession_label is null and category_code is null from public.jobeen_saved_jcard_previews_v2() where card_side='personal'),'W3 hidden face loses profession immediately');
select pg_temp.combined_assert((select not available and avatar_ref is null from public.jobeen_saved_jcard_previews_v3() where card_side='personal'),'W3.1 hidden portrait revoked');
select pg_temp.combined_assert((select e->>'available'='false' and e->'row'->>'avatar_ref' is null and e->'row'->>'background_id' is null and e->'row'->>'title'='JCard no disponible' from jsonb_array_elements(public.jobeen_saved_jcard_delta(current_setting('test.wallet_known')::jsonb)) e where e->>'key'='72222222-2222-4222-8222-222222222222:personal'),'delta revocation returns masked replacement not cached identity');
select pg_temp.combined_assert(public.jobeen_wallet_contact_action('72222222-2222-4222-8222-222222222222','personal','message') is null,'W3 hidden face denies contact action');
select pg_temp.combined_assert((select wallet_note='private note A' and wallet_open_count=1 from public.jobeen_saved_jcards where card_side='personal'),'A-B-A private notes and counts intact');
delete from public.jobeen_saved_jcards where card_side='personal';
select pg_temp.combined_assert((select count(*)=1 from public.jobeen_saved_jcards),'remove hidden reference and private metadata together');
select pg_temp.combined_assert(jsonb_array_length(public.jobeen_saved_jcard_delta(current_setting('test.wallet_known')::jsonb))=1,'delta omits removed references');
reset role;
update public.jobeen_saved_jcards set created_at=now()-interval '200 days' where saver_id='71111111-1111-4111-8111-111111111111';
set local role authenticated;
select set_config('request.jwt.claim.sub','71111111-1111-4111-8111-111111111111',true);
select pg_temp.combined_assert((public.jobeen_wallet_maintenance()->>'warning')::int=1,'expired old reference receives notice before deletion');
select pg_temp.combined_assert((public.jobeen_wallet_maintenance()->>'removed')::int=0,'no immediate deletion before grace');
reset role;
update public.jobeen_saved_jcards set wallet_expiry_notice_at=now()-interval '16 days' where saver_id='71111111-1111-4111-8111-111111111111';
set local role authenticated;
select set_config('request.jwt.claim.sub','71111111-1111-4111-8111-111111111111',true);
update public.jobeen_saved_jcards set favorite=true where card_side='business';
select pg_temp.combined_assert((public.jobeen_wallet_maintenance()->>'removed')::int=0,'favorites never expire');
update public.jobeen_saved_jcards set favorite=false where card_side='business';
select pg_temp.combined_assert((public.jobeen_wallet_maintenance()->>'warning')::int=1,'unfavorite starts notice period again');
reset role;
update public.jobeen_saved_jcards set wallet_expiry_notice_at=now()-interval '16 days' where saver_id='71111111-1111-4111-8111-111111111111';
set local role authenticated;
select set_config('request.jwt.claim.sub','73333333-3333-4333-8333-333333333333',true);
select pg_temp.combined_assert((public.jobeen_wallet_maintenance()->>'removed')::int=0,'foreign wallet maintenance cannot remove owner rows');
select set_config('request.jwt.claim.sub','71111111-1111-4111-8111-111111111111',true);
select pg_temp.combined_assert((public.jobeen_wallet_maintenance()->>'removed')::int=1,'expired nonfavorite removed after full notice');
select pg_temp.combined_assert(not has_function_privilege('anon','public.jobeen_wallet_maintenance()','EXECUTE'),'anonymous maintenance denied');
select set_config('request.jwt.claim.sub','',true);
select pg_temp.combined_assert(not public.jobeen_wallet_move('72222222-2222-4222-8222-222222222222','business',1),'no identity cannot reorder');
reset role;
select pg_temp.combined_assert(not has_function_privilege('anon','public.jobeen_saved_jcard_delta(jsonb)','EXECUTE'),'anonymous delta denied');
select pg_temp.combined_assert(not has_function_privilege('anon','public.jobeen_wallet_record_open(uuid,text)','EXECUTE') and not has_function_privilege('anon','public.jobeen_wallet_move(uuid,text,integer)','EXECUTE'),'anonymous wallet actions denied');

select pg_temp.combined_assert(not has_function_privilege('anon','public.jobeen_wallet_order_snapshot()','EXECUTE') and not has_function_privilege('anon','public.jobeen_wallet_move_to(uuid,text,uuid,text,boolean,text)','EXECUTE') and not has_function_privilege('anon','public.jobeen_saved_jcard_previews_v2()','EXECUTE'),'W3 anonymous access denied');
select pg_temp.combined_assert(not has_function_privilege('anon','public.jobeen_saved_jcard_previews_v3()','EXECUTE'),'W3.1 anonymous preview denied');

select pg_temp.combined_assert(not has_function_privilege('anon','public.jobeen_wallet_contact_action(uuid,text,text)','EXECUTE') and not has_function_privilege('anon','public.jobeen_wallet_set_availability_preference(boolean)','EXECUTE'),'W3 anonymous consent and contact denied');

-- Recovery authority: synthetic session catalog only; no hosted data.
create table if not exists auth.sessions(id uuid primary key,user_id uuid not null references auth.users(id),not_after timestamptz);
create or replace function auth.jwt() returns jsonb language sql stable as $jwt$
 select coalesce(nullif(current_setting('request.jwt.claims',true),'')::jsonb,'{}'::jsonb)
$jwt$;
grant execute on function auth.jwt() to authenticated,anon;
\ir ../supabase/security-review/legacy-recovery-authorization.sql
-- A was deactivated in the preceding test. Use active C as the verified owner.
insert into auth.sessions(id,user_id) values
 ('e3333333-3333-4333-8333-333333333333','c3333333-3333-4333-8333-333333333333'),
 ('e2222222-2222-4222-8222-222222222222','b2222222-2222-4222-8222-222222222222'),
 ('e4444444-4444-4444-8444-444444444444','c3333333-3333-4333-8333-333333333333');
insert into jobeen_private.legacy_recovery_grants(id,owner_id,session_id,category,payload_sha256,proof_reference,reauthenticated_at,consented_at,expires_at)
values('d3333333-3333-4333-8333-333333333333','c3333333-3333-4333-8333-333333333333','e3333333-3333-4333-8333-333333333333',
 'post-drafts',repeat('a',64),gen_random_uuid(),now()-interval '30 seconds',now()-interval '10 seconds',now()+interval '2 minutes');
insert into jobeen_private.legacy_recovery_grants(id,owner_id,session_id,category,payload_sha256,proof_reference,reauthenticated_at,consented_at,expires_at)
values('d4444444-4444-4444-8444-444444444444','c3333333-3333-4333-8333-333333333333','e3333333-3333-4333-8333-333333333333',
 'post-drafts',encode(sha256(convert_to('fixture authorized bytes','UTF8')),'hex'),gen_random_uuid(),now()-interval '30 seconds',now()-interval '10 seconds',now()+interval '2 minutes');
insert into jobeen_private.legacy_recovery_payloads(grant_id,payload) values('d4444444-4444-4444-8444-444444444444','fixture authorized bytes');
set local role authenticated;
select set_config('request.jwt.claim.sub','c3333333-3333-4333-8333-333333333333',true);
select set_config('request.jwt.claims','{"session_id":"e3333333-3333-4333-8333-333333333333","is_anonymous":false}',true);
select pg_temp.combined_assert(public.jobin_legacy_recovery_text_posts('d4444444-4444-4444-8444-444444444444')='fixture authorized bytes','authorized exact payload delivered');
select pg_temp.combined_assert(public.jobin_legacy_recovery_text_posts('d3333333-3333-4333-8333-333333333333') is null,'grant without payload cannot fetch data');
select pg_temp.combined_deny($q$select * from jobeen_private.legacy_recovery_payloads$q$);
select pg_temp.combined_deny($q$update jobeen_private.legacy_recovery_payloads set payload='forged'$q$);
select pg_temp.combined_assert(public.jobin_legacy_recovery_authorized('d3333333-3333-4333-8333-333333333333','post-drafts',repeat('a',64)),'exact owner session category and payload approved');
select pg_temp.combined_assert(not public.jobin_legacy_recovery_authorized('d3333333-3333-4333-8333-333333333333','flash-draft',repeat('a',64)),'category substitution denied');
select pg_temp.combined_assert(not public.jobin_legacy_recovery_authorized('d3333333-3333-4333-8333-333333333333','post-drafts',repeat('b',64)),'payload substitution denied');
select pg_temp.combined_deny($q$select * from jobeen_private.legacy_recovery_grants$q$);
select pg_temp.combined_deny($q$update jobeen_private.legacy_recovery_grants set revoked_at=null$q$);
select set_config('request.jwt.claims','{"session_id":"e4444444-4444-4444-8444-444444444444"}',true);
select pg_temp.combined_assert(not public.jobin_legacy_recovery_authorized('d3333333-3333-4333-8333-333333333333','post-drafts',repeat('a',64)),'another session of same owner denied');
select set_config('request.jwt.claim.sub','b2222222-2222-4222-8222-222222222222',true);
select set_config('request.jwt.claims','{"session_id":"e2222222-2222-4222-8222-222222222222"}',true);
select pg_temp.combined_assert(not public.jobin_legacy_recovery_authorized('d3333333-3333-4333-8333-333333333333','post-drafts',repeat('a',64)),'other owner denied');
select pg_temp.combined_assert(public.jobin_legacy_recovery_text_posts('d4444444-4444-4444-8444-444444444444') is null,'other owner cannot fetch recovery payload');
reset role;
update jobeen_private.legacy_recovery_payloads set payload='tampered fixture' where grant_id='d4444444-4444-4444-8444-444444444444';
update jobeen_private.legacy_recovery_grants set revoked_at=now() where id='d3333333-3333-4333-8333-333333333333';
set local role authenticated;
select set_config('request.jwt.claim.sub','c3333333-3333-4333-8333-333333333333',true);
select set_config('request.jwt.claims','{"session_id":"e3333333-3333-4333-8333-333333333333"}',true);
select pg_temp.combined_assert(not public.jobin_legacy_recovery_authorized('d3333333-3333-4333-8333-333333333333','post-drafts',repeat('a',64)),'revoked grant denied');
select pg_temp.combined_assert(public.jobin_legacy_recovery_text_posts('d4444444-4444-4444-8444-444444444444') is null,'changed payload fails digest verification');
reset role;
update jobeen_private.legacy_recovery_grants set revoked_at=null where id='d3333333-3333-4333-8333-333333333333';
delete from auth.sessions where id='e3333333-3333-4333-8333-333333333333';
set local role authenticated;
select pg_temp.combined_assert(not public.jobin_legacy_recovery_authorized('d3333333-3333-4333-8333-333333333333','post-drafts',repeat('a',64)),'deleted session denied even with old JWT');
reset role;
select pg_temp.combined_assert(not has_function_privilege('anon','public.jobin_legacy_recovery_authorized(uuid,text,text)','EXECUTE'),'anonymous recovery denied');

rollback;
