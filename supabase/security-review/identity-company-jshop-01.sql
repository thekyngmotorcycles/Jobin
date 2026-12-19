-- Candidate only: canonical company seller and private listing media.
-- Preserve existing marketplace rows, indexes, map queries and personal API.
-- Requires canonical identity and company feed photos candidates.
alter table public.jshop_seller_locations add constraint jshop_location_profile_fkey
 foreign key(seller_id) references public.profiles(id) on delete cascade;
alter table public.jshop_seller_locations drop constraint jshop_seller_locations_seller_id_fkey;

create table private.jobin_company_listing_provenance(
 listing_id uuid primary key references public.jshop_listings(id) on delete restrict,
 company_id uuid not null references public.companies(profile_id) on delete restrict,
 created_by_actor uuid not null references auth.users(id) on delete restrict,
 updated_by_actor uuid not null references auth.users(id) on delete restrict
);
alter table private.jobin_company_listing_provenance enable row level security;
revoke all on private.jobin_company_listing_provenance from public,anon,authenticated,service_role;

-- A logical bucket in the existing Storage service, not another provider.
-- Existing JShop bucket is public: RLS alone cannot protect its public URLs.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('jobeen-company-jshop-photos','jobeen-company-jshop-photos',false,6291456,array['image/jpeg']);
create function private.jobin_jshop_manager(p_company uuid) returns boolean
language plpgsql stable security definer set search_path='' as $fn$
begin
 if p_company is null then return false;end if;
 perform private.jobin_workspace_require(p_company,'jshop.manage');return true;
 exception when insufficient_privilege then return false;
end $fn$;
create function private.jobin_jshop_photo_upload(p_path text) returns boolean
language sql stable security definer set search_path='' as $fn$
 select coalesce(p_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/jshop/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$',false)
 and private.jobin_jshop_manager(private.jobin_feed_photo_company(p_path))
$fn$;
revoke all on function private.jobin_jshop_manager(uuid),private.jobin_jshop_photo_upload(text) from public,anon,authenticated,service_role;
grant execute on function private.jobin_jshop_manager(uuid),private.jobin_jshop_photo_upload(text) to authenticated;

-- No direct writes of company records, even under broader legacy policies.
create policy jobin_jshop_company_insert_boundary on public.jshop_listings as restrictive for insert to authenticated
 with check(private.jobin_feed_account_author(seller_id));
create policy jobin_jshop_company_update_boundary on public.jshop_listings as restrictive for update to authenticated
 using(private.jobin_feed_account_author(seller_id)) with check(private.jobin_feed_account_author(seller_id));
create policy jobin_jshop_company_delete_boundary on public.jshop_listings as restrictive for delete to authenticated
 using(private.jobin_feed_account_author(seller_id));
create policy jobin_jshop_location_insert_boundary on public.jshop_seller_locations as restrictive for insert to authenticated
 with check(private.jobin_feed_account_author(seller_id));
create policy jobin_jshop_location_update_boundary on public.jshop_seller_locations as restrictive for update to authenticated
 using(private.jobin_feed_account_author(seller_id)) with check(private.jobin_feed_account_author(seller_id));
create policy jobin_jshop_location_delete_boundary on public.jshop_seller_locations as restrictive for delete to authenticated
 using(private.jobin_feed_account_author(seller_id));
create policy jobin_jshop_location_read_boundary on public.jshop_seller_locations as restrictive for select to authenticated
 using(seller_id=auth.uid());
-- Company listings inherit the real catalog visibility, plus a mandatory
-- block/active-account boundary. Private management uses scoped RPCs.
create function private.jobin_jshop_listing_visible(p_seller uuid,p_status text) returns boolean
language sql stable security definer set search_path='' as $fn$
 select exists(select 1 from public.profiles p where p.id=p_seller and
 (p.identity_kind='account' or (p.identity_kind='business' and p.deactivated_at is null
 and auth.uid() is not null and exists(select 1 from public.profiles v where v.id=auth.uid() and v.login_user_id=v.id and v.deactivated_at is null)
 and not private.is_blocked(p_seller,auth.uid())
 and (p_status='published' or private.jobin_jshop_manager(p_seller)))))
$fn$;
revoke all on function private.jobin_jshop_listing_visible(uuid,text) from public,anon,authenticated,service_role;
grant execute on function private.jobin_jshop_listing_visible(uuid,text) to anon,authenticated;
create policy jobin_jshop_company_read_boundary on public.jshop_listings as restrictive for select to anon,authenticated
 using(private.jobin_jshop_listing_visible(seller_id,status));
create policy jobin_jshop_company_manage_read on public.jshop_listings for select to authenticated
 using(private.jobin_jshop_manager(seller_id));

create function private.jobin_jshop_photo_read(p_path text) returns boolean
language sql stable security invoker set search_path='' as $fn$
 select auth.uid() is not null and exists(select 1 from public.jshop_listings l
 where l.seller_id=private.jobin_feed_photo_company(p_path) and l.photo_paths @> array[p_path])
$fn$;
revoke all on function private.jobin_jshop_photo_read(text) from public,anon,authenticated,service_role;
grant execute on function private.jobin_jshop_photo_read(text) to anon,authenticated;
create policy jobin_jshop_company_photo_insert on storage.objects for insert to authenticated
 with check(bucket_id='jobeen-company-jshop-photos' and private.jobin_jshop_photo_upload(name));
create policy jobin_jshop_company_photo_insert_boundary on storage.objects as restrictive for insert to authenticated
 with check(case when bucket_id='jobeen-company-jshop-photos' then private.jobin_jshop_photo_upload(name)
 when bucket_id='jshop-photos' then private.jobin_feed_photo_company(name) is null else true end);
create policy jobin_jshop_company_photo_read on storage.objects for select to authenticated
 using(bucket_id='jobeen-company-jshop-photos' and private.jobin_jshop_photo_read(name));
create policy jobin_jshop_company_photo_read_boundary on storage.objects as restrictive for select to anon,authenticated
 using(case when bucket_id='jobeen-company-jshop-photos' then private.jobin_jshop_photo_read(name)
 when bucket_id='jshop-photos' then private.jobin_feed_photo_company(name) is null else true end);
create policy jobin_jshop_company_photo_update_boundary on storage.objects as restrictive for update to anon,authenticated
 using(bucket_id<>'jobeen-company-jshop-photos' and (bucket_id<>'jshop-photos' or private.jobin_feed_photo_company(name) is null))
 with check(bucket_id<>'jobeen-company-jshop-photos' and (bucket_id<>'jshop-photos' or private.jobin_feed_photo_company(name) is null));
create policy jobin_jshop_company_photo_delete_boundary on storage.objects as restrictive for delete to anon,authenticated
 using(bucket_id<>'jobeen-company-jshop-photos' and (bucket_id<>'jshop-photos' or private.jobin_feed_photo_company(name) is null));
create policy jobin_jshop_company_photo_anon_insert on storage.objects as restrictive for insert to anon
 with check(bucket_id<>'jobeen-company-jshop-photos' and (bucket_id<>'jshop-photos' or private.jobin_feed_photo_company(name) is null));
create index jobin_jshop_photo_reference on public.jshop_listings using gin(photo_paths);

create function private.jobin_company_jshop_location(p_company uuid,p_city text,p_label text,p_lat double precision,p_lon double precision)
returns void language plpgsql security definer set search_path='' as $fn$
declare a uuid;
begin
 perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));
 a:=private.jobin_workspace_require(p_company,'jshop.manage');
 if p_lat is null or p_lon is null or p_lat not between -90 and 90 or p_lon not between -180 and 180
 then raise exception 'Invalid location' using errcode='22023';end if;
 insert into public.jshop_seller_locations(seller_id,city,label,location_lat,location_lon)
 values(p_company,btrim(p_city),btrim(p_label),p_lat,p_lon)
 on conflict(seller_id) do update set city=excluded.city,label=excluded.label,location_lat=excluded.location_lat,location_lon=excluded.location_lon,updated_at=now();
end $fn$;
create function private.jobin_company_jshop_read_location(p_company uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $fn$
declare a uuid:=private.jobin_workspace_require(p_company,'jshop.manage');
begin
 return (select jsonb_build_object('seller_id',seller_id,'city',city,'label',label,'location_lat',location_lat,'location_lon',location_lon)
 from public.jshop_seller_locations where seller_id=p_company);
end $fn$;

create function private.jobin_company_jshop_publish(p_company uuid,p_id uuid,p_title text,p_description text,p_category text,p_condition text,p_price numeric,p_currency text,p_location text,p_lat double precision,p_lon double precision,p_paths text[])
returns uuid language plpgsql security definer set search_path='' as $fn$
declare a uuid; old_row public.jshop_listings%rowtype; lat double precision; lon double precision;
begin
 if p_company is null or p_id is null or p_id='00000000-0000-0000-0000-000000000000'::uuid
 or p_lat is null or p_lon is null or p_lat not between -90 and 90 or p_lon not between -180 and 180
 or coalesce(char_length(btrim(p_description)),0) not between 1 and 2000 or coalesce(char_length(btrim(p_location)),0) not between 1 and 120
 or p_paths is null or cardinality(p_paths) not between 1 and 5 then raise exception 'Invalid listing' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));
 a:=private.jobin_workspace_require(p_company,'jshop.manage');
 lat:=round(p_lat::numeric,2)::double precision;lon:=round(p_lon::numeric,2)::double precision;
 select * into old_row from public.jshop_listings where id=p_id;
 if found then
 if old_row.seller_id=p_company and old_row.title=btrim(p_title) and old_row.description=btrim(p_description)
 and old_row.category=p_category and old_row.item_condition=p_condition and old_row.price=p_price and old_row.currency=p_currency
 and old_row.location=btrim(p_location) and old_row.location_lat=lat and old_row.location_lon=lon
 and old_row.photo_paths=p_paths and old_row.status='published'
 and exists(select 1 from private.jobin_company_listing_provenance r where r.listing_id=p_id and r.company_id=p_company and r.created_by_actor=a)
 then return p_id;end if;
 raise exception 'Listing unavailable' using errcode='42501';
 end if;
 if (select count(distinct x) from unnest(p_paths) x)<>cardinality(p_paths)
 or exists(select 1 from unnest(p_paths) x where private.jobin_feed_photo_company(x) is distinct from p_company
 or not private.jobin_jshop_photo_upload(x)
 or not exists(select 1 from storage.objects o where o.bucket_id='jobeen-company-jshop-photos' and o.name=x))
 or exists(select 1 from public.jshop_listings l where l.photo_paths&&p_paths)
 then raise exception 'Listing photo unavailable' using errcode='42501';end if;
 -- Existing location trigger checks the company's own selling location.
 insert into public.jshop_listings(id,seller_id,title,description,category,item_condition,price,currency,location,location_lat,location_lon,photo_paths,status)
 values(p_id,p_company,btrim(p_title),btrim(p_description),p_category,p_condition,p_price,p_currency,btrim(p_location),lat,lon,p_paths,'published');
 insert into private.jobin_company_listing_provenance(listing_id,company_id,created_by_actor,updated_by_actor) values(p_id,p_company,a,a);
 return p_id;
end $fn$;

create function private.jobin_company_jshop_status(p_company uuid,p_id uuid,p_status text) returns void
language plpgsql security definer set search_path='' as $fn$
declare a uuid;
begin
 if p_status is null or p_status not in ('published','paused','sold') then raise exception 'Invalid status' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));
 a:=private.jobin_workspace_require(p_company,'jshop.manage');
 update public.jshop_listings l set status=p_status,updated_at=now() where l.id=p_id and l.seller_id=p_company
 and exists(select 1 from private.jobin_company_listing_provenance r where r.listing_id=l.id and r.company_id=p_company);
 if not found then raise exception 'Listing unavailable' using errcode='42501';end if;
 update private.jobin_company_listing_provenance set updated_by_actor=a where listing_id=p_id;
end $fn$;
create function private.jobin_company_jshop_list(p_company uuid,p_after uuid,p_limit integer) returns jsonb
language plpgsql stable security definer set search_path='' as $fn$
declare a uuid:=private.jobin_workspace_require(p_company,'jshop.manage');items jsonb;
begin
 if p_limit is null or p_limit not between 1 and 100 then raise exception 'Invalid page' using errcode='22023';end if;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.id),'[]'::jsonb) into items from
 (select * from public.jshop_listings where seller_id=p_company and (p_after is null or id>p_after) order by id limit p_limit) q;
 return jsonb_build_object('items',items,'nextCursor',case when jsonb_array_length(items)=p_limit then items->(p_limit-1)->>'id' else null end);
end $fn$;

create function public.jobin_company_jshop_location(p_company uuid,p_city text,p_label text,p_lat double precision,p_lon double precision) returns void language sql security invoker set search_path='' as $$select private.jobin_company_jshop_location($1,$2,$3,$4,$5)$$;
create function public.jobin_company_jshop_read_location(p_company uuid) returns jsonb language sql stable security invoker set search_path='' as $$select private.jobin_company_jshop_read_location($1)$$;
create function public.jobin_company_jshop_publish(p_company uuid,p_id uuid,p_title text,p_description text,p_category text,p_condition text,p_price numeric,p_currency text,p_location text,p_lat double precision,p_lon double precision,p_paths text[]) returns uuid language sql security invoker set search_path='' as $$select private.jobin_company_jshop_publish($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)$$;
create function public.jobin_company_jshop_status(p_company uuid,p_id uuid,p_status text) returns void language sql security invoker set search_path='' as $$select private.jobin_company_jshop_status($1,$2,$3)$$;
create function public.jobin_company_jshop_list(p_company uuid,p_after uuid,p_limit integer) returns jsonb language sql stable security invoker set search_path='' as $$select private.jobin_company_jshop_list($1,$2,$3)$$;
revoke all on function private.jobin_company_jshop_location(uuid,text,text,double precision,double precision),
 public.jobin_company_jshop_location(uuid,text,text,double precision,double precision),
 private.jobin_company_jshop_read_location(uuid),
 public.jobin_company_jshop_read_location(uuid),
 private.jobin_company_jshop_publish(uuid,uuid,text,text,text,text,numeric,text,text,double precision,double precision,text[]),
 public.jobin_company_jshop_publish(uuid,uuid,text,text,text,text,numeric,text,text,double precision,double precision,text[]),
 private.jobin_company_jshop_status(uuid,uuid,text),
 public.jobin_company_jshop_status(uuid,uuid,text),
 private.jobin_company_jshop_list(uuid,uuid,integer),
 public.jobin_company_jshop_list(uuid,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function private.jobin_company_jshop_location(uuid,text,text,double precision,double precision),
 public.jobin_company_jshop_location(uuid,text,text,double precision,double precision),
 private.jobin_company_jshop_read_location(uuid),
 public.jobin_company_jshop_read_location(uuid),
 private.jobin_company_jshop_publish(uuid,uuid,text,text,text,text,numeric,text,text,double precision,double precision,text[]),
 public.jobin_company_jshop_publish(uuid,uuid,text,text,text,text,numeric,text,text,double precision,double precision,text[]),
 private.jobin_company_jshop_status(uuid,uuid,text),
 public.jobin_company_jshop_status(uuid,uuid,text),
 private.jobin_company_jshop_list(uuid,uuid,integer),
 public.jobin_company_jshop_list(uuid,uuid,integer) to authenticated;
notify pgrst,'reload schema';
