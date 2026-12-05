-- Owner-approved policy candidate. Apply hosted only after CI and separate approval.
-- No new service or global cleanup job. Maintenance runs only on the owner's Wallet visit.
alter table public.jobeen_saved_jcards add column wallet_expiry_notice_at timestamptz;
create function jobeen_private.wallet_limits_and_retention()
returns trigger language plpgsql security definer set search_path='' as $fn$
begin
 if tg_op='INSERT' or new.favorite is distinct from old.favorite then
  perform pg_advisory_xact_lock(hashtextextended(new.saver_id::text,0));
  if tg_op='INSERT' and not exists(select 1 from public.jobeen_saved_jcards s where s.saver_id=new.saver_id and s.target_id=new.target_id and s.card_side=new.card_side)
   and (select count(*) from public.jobeen_saved_jcards s where s.saver_id=new.saver_id)>=250 then
   raise exception 'Wallet admite hasta 250 JCards guardadas.' using errcode='P0001';
  end if;
  if new.favorite and (tg_op='INSERT' or not old.favorite)
   and (select count(*) from public.jobeen_saved_jcards s where s.saver_id=new.saver_id and s.favorite)>=100 then
   raise exception 'Wallet admite hasta 100 JCards favoritas.' using errcode='P0001';
  end if;
 end if;
 if tg_op='UPDATE' and (new.wallet_last_opened is distinct from old.wallet_last_opened or new.favorite is distinct from old.favorite) then
  new.wallet_expiry_notice_at:=null;
 end if;
 return new;
end
$fn$;
revoke all on function jobeen_private.wallet_limits_and_retention() from public,anon,authenticated;
create trigger jobeen_wallet_limits_retention before insert or update on public.jobeen_saved_jcards for each row execute function jobeen_private.wallet_limits_and_retention();

create function jobeen_private.wallet_maintenance()
returns jsonb language plpgsql volatile security definer set search_path='' as $fn$
declare viewer uuid:=auth.uid(); removed integer; warning integer; stamp timestamptz:=statement_timestamp();
begin
 if viewer is null or not exists(select 1 from public.profiles p where p.id=viewer and p.deactivated_at is null) then
  raise exception 'Authentication required' using errcode='42501';
 end if;
 perform pg_advisory_xact_lock(hashtextextended(viewer::text,0));
 -- No deletion before 180 days AND a full 15-day notice period. Late first
 -- visits receive the grace period instead of silently losing saved cards.
 delete from public.jobeen_saved_jcards s where s.saver_id=viewer and not s.favorite
  and greatest(s.created_at,coalesce(s.wallet_last_opened,s.created_at))<=stamp-interval '180 days'
  and s.wallet_expiry_notice_at<=stamp-interval '15 days';
 get diagnostics removed=row_count;
 update public.jobeen_saved_jcards s set wallet_expiry_notice_at=stamp
 where s.saver_id=viewer and not s.favorite and s.wallet_expiry_notice_at is null
  and greatest(s.created_at,coalesce(s.wallet_last_opened,s.created_at))<=stamp-interval '165 days';
 select count(*) into warning from public.jobeen_saved_jcards s where s.saver_id=viewer and not s.favorite and s.wallet_expiry_notice_at is not null;
 return jsonb_build_object('warning',warning,'removed',removed);
end
$fn$;
revoke all on function jobeen_private.wallet_maintenance() from public,anon,authenticated;
grant execute on function jobeen_private.wallet_maintenance() to authenticated;
create function public.jobeen_wallet_maintenance()
returns jsonb language sql volatile security invoker set search_path='' as $fn$
 select jobeen_private.wallet_maintenance()
$fn$;
revoke all on function public.jobeen_wallet_maintenance() from public,anon,authenticated;
grant execute on function public.jobeen_wallet_maintenance() to authenticated;
