-- IDENTITY-01: private business documents. Disposable candidate only.
-- Reuse the existing private buckets and credential/verification records.
-- No file copies, new buckets, public URLs, hosted changes or transfer RPC.
do $preflight$
begin
 if (select count(*) from storage.buckets where id in ('professional-certificates','company-documents') and public=false)<>2
 then raise exception 'Existing private document buckets required';end if;
 if exists(select 1 from storage.objects where bucket_id in ('professional-certificates','company-documents') and split_part(name,'/',1)='business')
 then raise exception 'Reserved namespace already exists; review before installation';end if;
end $preflight$;
alter table public.credential_requests add column submitted_by_actor uuid references auth.users(id) on delete restrict;

-- A strict namespace, independent of the user who uploaded the object.
-- A malformed or unknown business path is never a personal path.
create function private.jobin_business_document_company(p_path text) returns uuid
language sql immutable set search_path='' as $fn$
 select case when p_path ~ '^business/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(pdf|jpg|png)$'
 then split_part(p_path,'/',2)::uuid end
$fn$;
revoke all on function private.jobin_business_document_company(text) from public,anon,authenticated,service_role;

create function private.jobin_business_document_access(p_bucket text,p_path text,p_write boolean)
returns boolean language plpgsql stable security definer set search_path='' as $fn$
declare c uuid:=private.jobin_business_document_company(p_path);
begin
 if auth.uid() is null or c is null or p_bucket not in ('professional-certificates','company-documents') or p_write is null then return false;end if;
 begin
  perform private.jobin_workspace_require(c,'documents.manage');
  return true;
 exception when insufficient_privilege then null;end;
 if p_write then return false;end if;
 -- Reviewers keep existing step-up requirements; only submitted evidence,
 -- not unsubmitted files, can be read through reviewer authority.
 if p_bucket='professional-certificates' then
  return private.is_credential_reviewer() and exists(select 1 from public.credential_requests r where r.owner_id=c and r.storage_path=p_path);
 end if;
 return private.is_moderator() and exists(select 1 from public.company_documents d join public.company_verification_requests r on r.id=d.request_id where r.company_id=c and d.storage_path=p_path);
end $fn$;
revoke all on function private.jobin_business_document_access(text,text,boolean) from public,anon,authenticated,service_role;
grant execute on function private.jobin_business_document_access(text,text,boolean) to authenticated;

-- Permissive policies add only the required operations; restrictive policies
-- prevent older broad grants (e.g. uploader ownership) bypassing the scope.
create policy jobin_business_document_insert on storage.objects for insert to authenticated
 with check(private.jobin_business_document_access(bucket_id,name,true));
create policy jobin_business_document_read on storage.objects for select to authenticated
 using(private.jobin_business_document_access(bucket_id,name,false));
create policy jobin_business_document_insert_boundary on storage.objects as restrictive for insert to authenticated
 with check(bucket_id not in ('professional-certificates','company-documents') or split_part(name,'/',1)<>'business' or private.jobin_business_document_access(bucket_id,name,true));
create policy jobin_business_document_read_boundary on storage.objects as restrictive for select to authenticated
 using(bucket_id not in ('professional-certificates','company-documents') or split_part(name,'/',1)<>'business' or private.jobin_business_document_access(bucket_id,name,false));
create policy jobin_business_document_immutable_update on storage.objects as restrictive for update to anon,authenticated
 using(bucket_id not in ('professional-certificates','company-documents') or split_part(name,'/',1)<>'business')
 with check(bucket_id not in ('professional-certificates','company-documents') or split_part(name,'/',1)<>'business');
create policy jobin_business_document_immutable_delete on storage.objects as restrictive for delete to anon,authenticated
 using(bucket_id not in ('professional-certificates','company-documents') or split_part(name,'/',1)<>'business');
create policy jobin_business_document_anon_read on storage.objects as restrictive for select to anon
 using(bucket_id not in ('professional-certificates','company-documents') or split_part(name,'/',1)<>'business');
create policy jobin_business_document_anon_insert on storage.objects as restrictive for insert to anon
 with check(bucket_id not in ('professional-certificates','company-documents') or split_part(name,'/',1)<>'business');

-- A former uploader cannot read business document metadata via the legacy
-- uploaded_by policy. New managers can use the same existing rows.
create policy jobin_business_document_metadata_read on public.company_documents for select to authenticated
 using(private.jobin_business_document_access('company-documents',storage_path,false));
create policy jobin_business_document_metadata_boundary on public.company_documents as restrictive for select to authenticated
 using(split_part(storage_path,'/',1)<>'business' or private.jobin_business_document_access('company-documents',storage_path,false));

create function private.jobin_company_submit_credential(p_company uuid,p_profession text,p_path text)
returns uuid language plpgsql security definer set search_path='' as $fn$
declare a uuid; result uuid; org_kind text;
begin
 if p_company is null or private.jobin_business_document_company(p_path) is distinct from p_company then raise exception 'Document scope mismatch' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));
 a:=private.jobin_workspace_require(p_company,'documents.manage');
 if not exists(select 1 from public.profession_catalog where code=p_profession and active) then raise exception 'Invalid profession' using errcode='22023';end if;
 if not exists(select 1 from storage.objects where bucket_id='professional-certificates' and name=p_path) then raise exception 'Upload required' using errcode='42501';end if;
 select kind into org_kind from public.organizations where profile_id=p_company for update;
 if not found then raise exception 'Organization unavailable' using errcode='42501';end if;
 insert into public.credential_requests(owner_id,profession_code,request_kind,organization_kind,storage_path,submitted_by_actor)
 values(p_company,p_profession,'organization',org_kind,p_path,a) returning id into result;
 return result;
end $fn$;
create function private.jobin_company_request_verification(p_company uuid,p_industry text,p_municipality text,p_state text)
returns uuid language plpgsql security definer set search_path='' as $fn$
declare a uuid; result uuid;
begin
 if p_company is null then raise exception 'Company unavailable' using errcode='42501';end if;
 if coalesce(length(btrim(p_industry)),0) not between 1 and 100 or coalesce(length(btrim(p_municipality)),0) not between 1 and 100 or coalesce(length(btrim(p_state)),0) not between 1 and 100 then raise exception 'Invalid request' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));
 a:=private.jobin_workspace_require(p_company,'documents.manage');
 if exists(select 1 from public.company_verification_requests r where r.company_id=p_company and r.status='pending') then raise exception 'Pending request already exists' using errcode='23505';end if;
 insert into public.company_verification_requests(company_id,submitted_by,industry,municipality,state)
 values(p_company,a,btrim(p_industry),btrim(p_municipality),btrim(p_state)) returning id into result;
 return result;
end $fn$;
create function private.jobin_company_attach_document(p_company uuid,p_request uuid,p_kind text,p_path text,p_authority text,p_number text,p_expires date)
returns uuid language plpgsql security definer set search_path='' as $fn$
declare a uuid; result uuid;
begin
 if p_company is null or p_request is null or private.jobin_business_document_company(p_path) is distinct from p_company then raise exception 'Document scope mismatch' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended('jobin_workspace:'||p_company::text,0));
 a:=private.jobin_workspace_require(p_company,'documents.manage');
 perform 1 from public.company_verification_requests r where r.id=p_request and r.company_id=p_company and r.status='pending' for update;
 if not found or not exists(select 1 from storage.objects where bucket_id='company-documents' and name=p_path) then raise exception 'Pending request and uploaded document required' using errcode='42501';end if;
 insert into public.company_documents(request_id,uploaded_by,kind,storage_path,issuing_authority,license_number,valid_until)
 values(p_request,a,p_kind,p_path,p_authority,p_number,p_expires) returning id into result;
 return result;
end $fn$;
-- Bounded metadata reads; no object content or cross-company fallback.
create function private.jobin_company_document_requests(p_company uuid,p_kind text,p_after uuid,p_limit integer)
returns jsonb language plpgsql stable security definer set search_path='' as $fn$
declare a uuid:=private.jobin_workspace_require(p_company,'documents.manage');items jsonb;
begin
 if p_limit is null or p_limit not between 1 and 50 or p_kind is null or p_kind not in ('credential','verification','document') then raise exception 'Invalid page' using errcode='22023';end if;
 select coalesce(jsonb_agg(q.item order by q.id),'[]'::jsonb) into items from (
 select s.id,s.item from (
 select r.id,to_jsonb(r)||jsonb_build_object('company_id',r.owner_id) item from public.credential_requests r where p_kind='credential' and r.owner_id=p_company
 union all
 select r.id,to_jsonb(r) from public.company_verification_requests r where p_kind='verification' and r.company_id=p_company
 union all
 select d.id,to_jsonb(d)||jsonb_build_object('company_id',r.company_id) from public.company_documents d join public.company_verification_requests r on r.id=d.request_id where p_kind='document' and r.company_id=p_company
 ) s where p_after is null or s.id>p_after order by s.id limit p_limit
 ) q;
 return jsonb_build_object('items',items,'nextCursor',case when jsonb_array_length(items)=p_limit then items->(p_limit-1)->>'id' else null end);
end $fn$;
create index jobin_credential_company_page on public.credential_requests(owner_id,id);
create index jobin_verification_company_page on public.company_verification_requests(company_id,id);
create index jobin_company_document_request_page on public.company_documents(request_id,id);

-- An uploader may not review their own submission even after leaving the company.
create or replace function private.jobin_company_credential_conflict() returns trigger
language plpgsql security definer set search_path='' as $fn$
begin
 if new.status is distinct from old.status and new.status in ('approved','rejected')
 and old.request_kind='organization'
 and exists(select 1 from public.profiles p where p.id=old.owner_id and p.identity_kind='business')
 and (old.submitted_by_actor=new.reviewed_by or exists(select 1 from private.jobin_workspace_members m where m.workspace_id=old.owner_id
 and m.member_id=new.reviewed_by and m.state='active' and m.role in ('owner','admin')))
 then raise exception 'Independent credential review required' using errcode='42501';end if;
 return new;
end $fn$;


create function public.jobin_company_submit_credential(p_company uuid,p_profession text,p_path text) returns uuid language sql security invoker set search_path='' as $$select private.jobin_company_submit_credential($1,$2,$3)$$;
create function public.jobin_company_request_verification(p_company uuid,p_industry text,p_municipality text,p_state text) returns uuid language sql security invoker set search_path='' as $$select private.jobin_company_request_verification($1,$2,$3,$4)$$;
create function public.jobin_company_attach_document(p_company uuid,p_request uuid,p_kind text,p_path text,p_authority text,p_number text,p_expires date) returns uuid language sql security invoker set search_path='' as $$select private.jobin_company_attach_document($1,$2,$3,$4,$5,$6,$7)$$;
create function public.jobin_company_document_requests(p_company uuid,p_kind text,p_after uuid,p_limit integer) returns jsonb language sql stable security invoker set search_path='' as $$select private.jobin_company_document_requests($1,$2,$3,$4)$$;
revoke all on function private.jobin_company_submit_credential(uuid,text,text),
 public.jobin_company_submit_credential(uuid,text,text),
 private.jobin_company_request_verification(uuid,text,text,text),
 public.jobin_company_request_verification(uuid,text,text,text),
 private.jobin_company_attach_document(uuid,uuid,text,text,text,text,date),
 public.jobin_company_attach_document(uuid,uuid,text,text,text,text,date),
 private.jobin_company_document_requests(uuid,text,uuid,integer),
 public.jobin_company_document_requests(uuid,text,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function private.jobin_company_submit_credential(uuid,text,text),
 public.jobin_company_submit_credential(uuid,text,text),
 private.jobin_company_request_verification(uuid,text,text,text),
 public.jobin_company_request_verification(uuid,text,text,text),
 private.jobin_company_attach_document(uuid,uuid,text,text,text,text,date),
 public.jobin_company_attach_document(uuid,uuid,text,text,text,text,date),
 private.jobin_company_document_requests(uuid,text,uuid,integer),
 public.jobin_company_document_requests(uuid,text,uuid,integer) to authenticated;
notify pgrst,'reload schema';
