-- Disposable CI only. Match the server-managed Auth column missing from the minimal fixture.
begin;
alter table auth.users add column if not exists raw_app_meta_data jsonb;
\ir ../supabase/security-review/jadmin-owner.sql
do $$
declare
  candidate uuid := gen_random_uuid();
  second_user uuid := gen_random_uuid();
  approval uuid := gen_random_uuid();
begin
  insert into auth.users(id,raw_user_meta_data,raw_app_meta_data) values
    (candidate,'{"display_name":"Operator","account_type":"personal"}','{"provider":"email"}'),
    (second_user,'{"display_name":"Reviewer","account_type":"personal","jobin_owner":true}',null);
  if has_function_privilege('authenticated','pg_temp.jadmin_owner(uuid,uuid,boolean,boolean,boolean)','EXECUTE')
    or has_function_privilege('anon','pg_temp.jadmin_owner(uuid,uuid,boolean,boolean,boolean)','EXECUTE')
    then raise exception 'Client can assign Owner'; end if;
  perform set_config('request.jwt.claim.sub',second_user::text,true);
  if private.is_credential_reviewer() or private.is_moderator() then raise exception 'User metadata elevated'; end if;
  perform pg_temp.jadmin_owner(candidate,approval,true,true,false);
  perform set_config('request.jwt.claim.sub',candidate::text,true);
  if not private.is_credential_reviewer() or private.is_moderator() then raise exception 'Grant mismatch'; end if;
  begin
    perform pg_temp.jadmin_owner(second_user,gen_random_uuid(),true,false,true);
    raise exception 'Unexpected second Owner';
  exception when raise_exception then if sqlerrm not like 'Revoke the existing%' then raise; end if; end;
  begin
    perform pg_temp.jadmin_owner(candidate,gen_random_uuid(),false,false,false);
    raise exception 'Unexpected revocation';
  exception when raise_exception then if sqlerrm not like 'Revocation must match%' then raise; end if; end;
  perform pg_temp.jadmin_owner(candidate,approval,false,false,false);
  if private.is_credential_reviewer() then raise exception 'Revocation failed'; end if;
  insert into private.credential_reviewers(user_id) values(candidate);
  perform pg_temp.jadmin_owner(candidate,approval,true,true,true);
  if not private.active_safety_moderator() then raise exception 'Moderator absent'; end if;
  perform pg_temp.jadmin_owner(candidate,approval,false,false,false);
  if not private.is_credential_reviewer() or private.is_moderator() or
    (select raw_app_meta_data from auth.users where id=candidate) is distinct from '{"provider":"email"}'::jsonb
    then raise exception 'Pre-existing grants or metadata changed'; end if;
end $$;
rollback;
