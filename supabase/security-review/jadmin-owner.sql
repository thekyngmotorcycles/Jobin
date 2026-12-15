-- Operator candidate only. Load inside the approved transaction on a private
-- connection. No migration, public RPC, embedded subject or invocation.
create function pg_temp.jadmin_owner(
  target uuid, approval uuid, assign boolean, credentials boolean, moderation boolean
) returns void language plpgsql security invoker set search_path='' as $$
declare
  metadata jsonb;
  added_credentials boolean := false;
  added_moderation boolean := false;
begin
  if target is null or approval is null or assign is null or credentials is null or moderation is null then
    raise exception 'Explicit target, approval and scopes required';
  end if;
  -- Serialize operator calls, including simultaneous requests for different users.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('jobin.jadmin.owner'));
  select coalesce(raw_app_meta_data,'{}'::jsonb) into metadata from auth.users where id=target for update;
  if not found or jsonb_typeof(metadata)<>'object' then raise exception 'Unknown owner account'; end if;
  if assign then
    if not (credentials or moderation) then raise exception 'No approved scope'; end if;
    if exists(select from auth.users where raw_app_meta_data ? 'jobin_owner') then
      raise exception 'Revoke the existing designation before assigning Owner';
    end if;
    if not exists(select from public.profiles where id=target and deactivated_at is null)
       or (private.safety_state(target)->>'accountBlocked')::boolean then
      raise exception 'Inactive owner account';
    end if;
    if credentials then
      insert into private.credential_reviewers(user_id) values(target) on conflict do nothing;
      added_credentials := found;
    end if;
    if moderation then
      insert into private.moderators(user_id) values(target) on conflict do nothing;
      added_moderation := found;
    end if;
    -- Server-managed designation only. Neither the app nor RLS grants rights from JWT metadata.
    update auth.users set raw_app_meta_data=metadata || jsonb_build_object('jobin_owner',
      jsonb_build_object('approval',approval,'credentials',added_credentials,'moderation',added_moderation))
      where id=target;
  else
    if credentials or moderation or metadata #>> '{jobin_owner,approval}' is distinct from approval::text then
      raise exception 'Revocation must match the original authorization';
    end if;
    -- Preserve grants that preceded this assignment.
    if metadata #> '{jobin_owner,credentials}' = 'true'::jsonb then
      delete from private.credential_reviewers where user_id=target;
    end if;
    if metadata #> '{jobin_owner,moderation}' = 'true'::jsonb then
      delete from private.moderators where user_id=target;
    end if;
    update auth.users set raw_app_meta_data=metadata-'jobin_owner' where id=target;
  end if;
  raise log 'JAdmin owner authorization %, assign %, operator %',approval,assign,session_user;
end $$;
revoke all on function pg_temp.jadmin_owner(uuid,uuid,boolean,boolean,boolean) from public,anon,authenticated,service_role;
