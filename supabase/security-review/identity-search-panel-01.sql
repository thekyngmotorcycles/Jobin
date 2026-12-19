-- Candidate: universal search and explicit Panel context. No screen changes.
-- Keep the installed legacy search projection (including its privacy rules).
-- These helpers disclose only the caller's valid identity and a block result.
grant execute on function private.jobin_jshop_human_actor() to authenticated;
create function private.jobin_search_not_blocked(p_target uuid) returns boolean
language sql stable security definer set search_path='' as $body$select auth.uid() is not null and not private.is_blocked(auth.uid(),p_target)$body$;
revoke all on function private.jobin_search_not_blocked(uuid) from public,anon,authenticated,service_role;
grant execute on function private.jobin_search_not_blocked(uuid) to authenticated;
create function private.jobin_identity_search(p_query text,p_city text,p_kind text,p_limit integer)
returns table(id uuid,name text,handle text,city text,region text,account_type text,profession text,identity_kind text)
language plpgsql stable security invoker set search_path='' as $fn$
declare a uuid:=private.jobin_jshop_human_actor();q text:=lower(left(ltrim(btrim(coalesce(p_query,'')),'@'),200));town text:=lower(left(btrim(coalesce(p_city,'')),100));
begin
 if p_kind is null or p_kind not in ('all','person','professional','company') or p_limit is null or p_limit not between 1 and 50
 then raise exception 'Invalid search' using errcode='22023';end if;
 return query
 with legacy as (
 select s.id,s.name,s.handle,s.city,s.region,s.account_type,s.profession,'legacy'::text as identity_kind
 from public.jobeen_find_all_accounts(q,town,50) s
 join public.profiles p on p.id=s.id
 where p.identity_kind='account' and p.deactivated_at is null
 and private.jobin_search_not_blocked(s.id)
 and (p_kind='all' or s.account_type=p_kind)
 ), businesses as (
 select p.id,p.display_name as name,j.handle,p.city,p.region,'company'::text as account_type,
 coalesce(p.industry,'') as profession,'business'::text as identity_kind
 from public.profiles p join public.jcard_profiles j on j.profile_id=p.id
 join public.companies c on c.profile_id=p.id
 where p.identity_kind='business' and p.deactivated_at is null
 and p_kind in ('all','company') and private.jobin_search_not_blocked(p.id)
 and (q='' or strpos(lower(p.display_name),q)>0 or strpos(lower(j.handle),q)>0 or strpos(lower(coalesce(p.industry,'')),q)>0)
 and (town='' or strpos(lower(coalesce(p.city,'')),town)>0)
 order by (lower(j.handle)=q) desc,p.display_name,p.id limit p_limit
 ), combined as (
 select * from legacy union all select * from businesses
 )
 select x.id,x.name,x.handle,x.city,x.region,x.account_type,x.profession,x.identity_kind
 from combined x order by (lower(x.handle)=q) desc,x.name,x.id limit p_limit;
end $fn$;

-- Return only the currently requested context. Do not return a company
-- from a card face, query parameter alone, or remembered selection.
create function private.jobin_panel_context(p_kind text,p_space uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $fn$
declare a uuid:=private.jobin_jshop_human_actor();p public.profiles;member record;label text;
begin
 if p_kind is null or p_kind not in ('personal','legacy-company','shared') then raise exception 'Panel unavailable' using errcode='42501';end if;
 select * into p from public.profiles where id=a;
 if p_kind in ('personal','legacy-company') then
 if p_space is not null then raise exception 'Panel unavailable' using errcode='42501';end if;
 if p_kind='legacy-company' and (p.account_type<>'company' or not exists(select 1 from public.organizations where profile_id=a))
 then raise exception 'Panel unavailable' using errcode='42501';end if;
 return jsonb_build_object('actorId',a,'kind',p_kind,'spaceId',null,'name',p.display_name,
 'accountType',p.account_type,'membership',null,'reviewer',private.is_credential_reviewer());
 end if;
 if p_space is null then raise exception 'Panel unavailable' using errcode='42501';end if;
 perform private.jobin_workspace_require(p_space,'workspace.read');
 select w.id,w.kind,w.name,m.role,m.state,m.revision into member
 from private.jobin_workspaces w join private.jobin_workspace_members m on m.workspace_id=w.id
 where w.id=p_space and m.member_id=a and m.state='active';
 if not found then raise exception 'Panel unavailable' using errcode='42501';end if;
 label:=member.name;
 if member.kind='business' then select display_name into label from public.profiles where id=p_space;end if;
 return jsonb_build_object('actorId',a,'kind','shared','spaceId',p_space,'name',label,'accountType',p.account_type,
 'membership',jsonb_build_object('id',member.id,'kind',member.kind,'name',label,'role',member.role,'state',member.state,'revision',member.revision),
 'reviewer',false);
end $fn$;
create function public.jobin_identity_search(p_query text,p_city text,p_kind text,p_limit integer)
returns table(id uuid,name text,handle text,city text,region text,account_type text,profession text,identity_kind text)
language sql stable security invoker set search_path='' as $$select * from private.jobin_identity_search($1,$2,$3,$4)$$;
create function public.jobin_panel_context(p_kind text,p_space uuid) returns jsonb
language sql stable security invoker set search_path='' as $$select private.jobin_panel_context($1,$2)$$;
revoke all on function private.jobin_identity_search(text,text,text,integer),public.jobin_identity_search(text,text,text,integer),
 private.jobin_panel_context(text,uuid),public.jobin_panel_context(text,uuid) from public,anon,authenticated,service_role;
grant execute on function private.jobin_identity_search(text,text,text,integer),public.jobin_identity_search(text,text,text,integer),
 private.jobin_panel_context(text,uuid),public.jobin_panel_context(text,uuid) to authenticated;
notify pgrst,'reload schema';
