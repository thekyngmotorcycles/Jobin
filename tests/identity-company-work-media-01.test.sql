-- Runs within verified employment fixture, after worker representation grant.
-- PostgreSQL-only provider-health fixture; no actual media service called.
insert into private.jobin_workspace_pilot(actor_id) values('f4444444-4444-4444-8444-444444444444');
select pg_temp.bi_actor('f4444444-4444-4444-8444-444444444444','f4444444-aaaa-4444-8444-444444444444');
select pg_temp.bi_ok(private.jobin_company_media_representation('f4444444-4444-4444-8444-444444444444','d1111111-1111-4111-8111-111111111111','electricista'),'represented worker eligible');
select pg_temp.bi_ok(not private.jobin_company_media_representation('a1111111-1111-4111-8111-111111111111','d1111111-1111-4111-8111-111111111111','electricista'),'owner role is not worker representation');
select pg_temp.bi_ok(not has_function_privilege('authenticated','private.jobin_bind_company_media(uuid,uuid)','execute'),'media binder not callable by client');
select pg_temp.bi_ok(not has_function_privilege('authenticated','private.jobin_company_highlight_source(uuid,uuid)','execute'),'source resolver not callable by client');
update private.media_safety_config set moderation_ready=true,video_ready=true,live_lease_supported=true,
 coverage=array['nudity','sexual_content','minors','blood','violence'],heartbeat_at=now() where id;
set local role authenticated;
select pg_temp.bi_denied($q$select public.jobin_request_company_live('d2222222-2222-4222-8222-222222222222','Wrong company','electricista','work','public',true)$q$);
select set_config('test.identity.company_live',public.jobin_request_company_live('d1111111-1111-4111-8111-111111111111','Company live','electricista','work','public',true)::text,true);
select set_config('test.identity.personal_live',public.jobin_request_work_live('Personal live','electricista','work','d1111111-1111-4111-8111-111111111111','public',true)::text,true);
reset role;
select pg_temp.bi_ok((select creator_id='f4444444-4444-4444-8444-444444444444' and business_author_id='d1111111-1111-4111-8111-111111111111' and status='pending' from public.work_media where id=current_setting('test.identity.company_live')::uuid),'company live retains human creator and pending moderation');
select pg_temp.bi_ok((select business_author_id is null from public.work_media where id=current_setting('test.identity.personal_live')::uuid),'old employer context does not imply business authorship');
select pg_temp.bi_ok(exists(select 1 from private.moderation_jobs where media_id=current_setting('test.identity.company_live')::uuid and kind='prepare_live'),'existing moderation job reused');
select pg_temp.bi_denied($q$select private.jobin_company_highlight_source(current_setting('test.identity.company_live')::uuid,'f4444444-4444-4444-8444-444444444444')$q$);
-- Existing video submission + trusted binder, same transaction as gateway
-- completion. Byte transfer and real provider workflow are separately gated.
insert into storage.objects(bucket_id,name) values('video-originals','f4444444-4444-4444-8444-444444444444/fixture.mp4');
select set_config('test.identity.company_flash',public.jobin_submit_work_video('Company flash','electricista','work','f4444444-4444-4444-8444-444444444444/fixture.mp4',0,30000,'d1111111-1111-4111-8111-111111111111',true)::text,true);
select private.jobin_bind_company_media(current_setting('test.identity.company_flash')::uuid,'d1111111-1111-4111-8111-111111111111');
select pg_temp.bi_ok((select business_author_id='d1111111-1111-4111-8111-111111111111' and creator_id='f4444444-4444-4444-8444-444444444444' from public.work_media where id=current_setting('test.identity.company_flash')::uuid),'flash provenance');
select pg_temp.bi_denied($q$update public.work_media set business_author_id=null where id=current_setting('test.identity.company_flash')::uuid$q$);
-- End live through the original broadcaster RPC; keep the company's source ID.
set local role authenticated;
select public.jobin_end_work_live(current_setting('test.identity.company_live')::uuid);
reset role;
select pg_temp.bi_ok(private.jobin_company_highlight_source(current_setting('test.identity.company_live')::uuid,'f4444444-4444-4444-8444-444444444444')='d1111111-1111-4111-8111-111111111111','ended source resolves original company');
select pg_temp.bi_denied($q$select private.jobin_company_highlight_source(current_setting('test.identity.company_live')::uuid,'a1111111-1111-4111-8111-111111111111')$q$);
-- Restore caller and leave verified-employment test's original end operation.
select pg_temp.bi_actor('a1111111-1111-4111-8111-111111111111','a1111111-aaaa-4111-8111-111111111111');
