-- Disposable legacy compatibility fixture; never install this fixture hosted.
\set ON_ERROR_STOP on
begin;
create table if not exists public.jcard_business_details(
 owner_id uuid primary key references public.profiles(id),business_handle text,name text not null
);
alter table public.jcard_business_details enable row level security;
grant select,insert,update on public.jcard_business_details to authenticated;
create policy identity_fixture_owner on public.jcard_business_details for all to authenticated
 using(owner_id=auth.uid()) with check(owner_id=auth.uid());
insert into auth.users(id,raw_user_meta_data) values
 ('a1111111-1111-4111-8111-111111111111','{"account_type":"personal","display_name":"A"}'),
 ('b2222222-2222-4222-8222-222222222222','{"account_type":"personal","display_name":"B"}');
update public.jcard_profiles set handle='Same_Profile' where profile_id='a1111111-1111-4111-8111-111111111111';
insert into public.usernames(user_id,username) values('a1111111-1111-4111-8111-111111111111','same_profile');
insert into public.jcard_business_details(owner_id,business_handle,name) values
 ('a1111111-1111-4111-8111-111111111111','legacy_business','Business A');
\ir ../supabase/security-review/identity-handles-01.sql
create function pg_temp.ih_ok(ok boolean,label text) returns void language plpgsql as $$begin
 if not coalesce(ok,false) then raise exception 'Identity handles: %',label;end if;end$$;
create function pg_temp.ih_collision(stmt text) returns void language plpgsql as $$begin
 begin execute stmt;exception when unique_violation then return;end;
 raise exception 'Expected handle collision';end$$;
select pg_temp.ih_ok((select cardinality(sources)=2 from private.jobin_identity_handles where handle='same_profile'),'mirror coalesced');
select pg_temp.ih_ok(not has_table_privilege('authenticated','private.jobin_identity_handles','select'),'index private');
select pg_temp.ih_ok(not has_function_privilege('authenticated','private.jobin_identity_handle_sync()','execute'),'trigger private');
set local role authenticated;
select set_config('request.jwt.claim.sub','b2222222-2222-4222-8222-222222222222',true);
select pg_temp.ih_ok(not public.jobeen_business_handle_available('legacy_business'),'hidden/other business reserved');
select pg_temp.ih_ok(not public.jobeen_business_handle_available('same_profile'),'profile reserved');
select pg_temp.ih_ok(public.jobeen_business_handle_available('free_name'),'free name available');
select pg_temp.ih_collision($q$insert into public.usernames(user_id,username) values('b2222222-2222-4222-8222-222222222222','legacy_business')$q$);
select pg_temp.ih_collision($q$select public.jobin_save_jcard('B','LEGACY_BUSINESS','[]','AVAILABLE','','')$q$);
select pg_temp.ih_collision($q$insert into public.jcard_business_details(owner_id,business_handle,name) values('b2222222-2222-4222-8222-222222222222','same_profile','Business B')$q$);
select set_config('request.jwt.claim.sub','a1111111-1111-4111-8111-111111111111',true);
select pg_temp.ih_ok(public.jobeen_business_handle_available('legacy_business'),'own legacy business name usable');
select pg_temp.ih_collision($q$update public.jcard_business_details set business_handle='same_profile' where owner_id=auth.uid()$q$);
select public.jobin_save_jcard('A','new_profile','[]','AVAILABLE','','');
select pg_temp.ih_ok(not public.jobeen_business_handle_available('same_profile'),'old mirror retains reservation');
update public.usernames set username='new_profile' where user_id=auth.uid();
select pg_temp.ih_ok(public.jobeen_business_handle_available('same_profile'),'old name released after both mirrors move');
select pg_temp.ih_collision($q$update public.jcard_business_details set business_handle='new_profile' where owner_id=auth.uid()$q$);
update public.jcard_business_details set business_handle=null where owner_id=auth.uid();
select set_config('request.jwt.claim.sub','b2222222-2222-4222-8222-222222222222',true);
select pg_temp.ih_ok(public.jobeen_business_handle_available('legacy_business'),'cleared legacy business handle released');
insert into public.usernames(user_id,username) values('b2222222-2222-4222-8222-222222222222','legacy_business');
select pg_temp.ih_collision($q$insert into public.jcard_business_details(owner_id,business_handle,name) values('b2222222-2222-4222-8222-222222222222','legacy_business','Business B')$q$);
reset role;
select pg_temp.ih_ok((select cardinality(sources)=2 from private.jobin_identity_handles where handle='new_profile'),'both new mirrors retained');
select pg_temp.ih_ok((select count(*)=2 from public.profiles),'no extra profiles');
rollback;
