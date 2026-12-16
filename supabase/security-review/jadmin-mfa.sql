-- JADMIN-ACT-02. Operator candidate, outside migrations. Apply once inside a
-- reviewed transaction, with the identity contracts documented in JADMIN_OWNER.
-- Uses the verified JWT supplied by PostgREST, never an AAL or ID argument.
create function private.jadmin_seconds() returns integer
language plpgsql stable security definer set search_path='' as $$
declare
  actor uuid := auth.uid();
  claims jsonb := nullif(current_setting('request.jwt.claims',true),'')::jsonb;
  checked_at numeric;
  deadline timestamptz;
begin
  if actor is null or claims->>'sub' is distinct from actor::text
     or claims->>'aal' is distinct from 'aal2'
     or jsonb_typeof(claims->'amr') is distinct from 'array'
     or claims->>'session_id' is null or claims->>'exp' is null then return 0; end if;

  select max((a->>'timestamp')::numeric) into checked_at
    from jsonb_array_elements(claims->'amr') a where a->>'method'='totp';
  if checked_at is null or checked_at>extract(epoch from statement_timestamp()) then return 0; end if;

  select least(to_timestamp(checked_at::double precision)+interval '30 minutes',
               to_timestamp((claims->>'exp')::double precision),s.not_after)
    into deadline
    from auth.sessions s
    join auth.mfa_factors f on f.id=s.factor_id and f.user_id=s.user_id
    join auth.users u on u.id=s.user_id
    join public.profiles p on p.id=u.id
    where s.id=(claims->>'session_id')::uuid and s.user_id=actor and s.aal='aal2'
      and f.factor_type='totp' and f.status='verified'
      and p.deactivated_at is null and u.deleted_at is null
      and (u.banned_until is null or u.banned_until<=statement_timestamp());
  return greatest(0,floor(extract(epoch from deadline-statement_timestamp()))::integer);
exception when invalid_text_representation or numeric_value_out_of_range or datetime_field_overflow then
  return 0;
end $$;
revoke all on function private.jadmin_seconds() from public,anon,authenticated,service_role;
grant execute on function private.jadmin_seconds() to authenticated;

-- Preflight returns only the caller's eligibility, never a queue or a credential.
-- The existing checks on each operation remain authoritative after discovery.
create function public.jobin_jadmin_access() returns jsonb
language sql stable security definer set search_path='' as $$
  select jsonb_build_object(
    'identity',coalesce(public.is_identity_reviewer(),false),
    'credentials',exists(select from private.credential_reviewers where user_id=auth.uid()),
    'moderation',exists(select from private.moderators where user_id=auth.uid())
      and not (private.safety_state(auth.uid())->>'accountBlocked')::boolean,
    'remaining',private.jadmin_seconds())
  where auth.uid() is not null and exists(select from public.profiles where id=auth.uid() and deactivated_at is null);
$$;
revoke all on function public.jobin_jadmin_access() from public,anon,authenticated,service_role;
grant execute on function public.jobin_jadmin_access() to authenticated;

-- Preserve the original predicates and OIDs used by the RPCs, table policies
-- and private buckets. Personal reads use their independent owner conditions.
create or replace function private.is_credential_reviewer() returns boolean
language sql stable security definer set search_path='' as $$
  select auth.uid() is not null and exists(select from private.credential_reviewers where user_id=auth.uid())
    and private.jadmin_seconds()>0;
$$;
create or replace function private.is_moderator() returns boolean
language sql stable security definer set search_path='' as $$
  select exists(select from private.moderators where user_id=auth.uid()) and private.jadmin_seconds()>0;
$$;

-- Identity is hosted separately. Preserve original bodies and their additional
-- checks, expose only the guarded signatures, and keep discovery available.
alter function public.identity_review_queue() set schema private;
alter function public.identity_review_history() set schema private;
alter function public.identity_review_decide(uuid,boolean,text) set schema private;
revoke all on function private.identity_review_queue(),private.identity_review_history(),
  private.identity_review_decide(uuid,boolean,text) from public,anon,authenticated,service_role;

create function private.jadmin_require_identity() returns void
language plpgsql stable security definer set search_path='' as $$
begin
  if public.is_identity_reviewer() is not true or private.jadmin_seconds()<=0 then
    raise insufficient_privilege using message='Requiere permiso de identidad y verificación administrativa reciente';
  end if;
end $$;
revoke all on function private.jadmin_require_identity() from public,anon,authenticated,service_role;

create function public.identity_review_queue() returns table(
  id uuid,user_id uuid,country_code text,document_type text,legal_name text,front_path text,
  back_path text,status text,submitted_at timestamptz,reviewed_at timestamptz,reviewer_notes text)
language plpgsql security definer set search_path='' as $$
begin
  perform private.jadmin_require_identity();
  return query select * from private.identity_review_queue();
end $$;
create function public.identity_review_history() returns table(
  request_id uuid,reviewer_id uuid,decision text,notes text,decided_at timestamptz)
language plpgsql security definer set search_path='' as $$
begin
  perform private.jadmin_require_identity();
  return query select * from private.identity_review_history();
end $$;
create function public.identity_review_decide(p_request uuid,p_approve boolean,p_notes text default null)
returns boolean language plpgsql security definer set search_path='' as $$
begin
  perform private.jadmin_require_identity();
  return private.identity_review_decide(p_request,p_approve,p_notes);
end $$;
revoke all on function public.identity_review_queue(),public.identity_review_history(),
  public.identity_review_decide(uuid,boolean,text) from public,anon,authenticated,service_role;
grant execute on function public.identity_review_queue(),public.identity_review_history(),
  public.identity_review_decide(uuid,boolean,text) to authenticated;

-- Restrictive policies only narrow existing SELECT grants, never add access.
create policy jadmin_identity_step_up on public.identity_verification_requests
  as restrictive for select to authenticated
  using (user_id=(select auth.uid()) or (select private.jadmin_seconds())>0);
create policy jadmin_document_step_up on storage.objects
  as restrictive for select to authenticated
  using (bucket_id<>'identity-documents' or split_part(name,'/',1)=(select auth.uid()::text)
         or (select private.jadmin_seconds())>0);
