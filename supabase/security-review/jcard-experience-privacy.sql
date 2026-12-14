-- Apply only with separate hosted approval and after the existing public-primary-experience contract.
-- A single statement changes both projections atomically and leaves the existing ACLs and RLS intact.
do $privacy$
declare
 aggregate_signature regprocedure := 'jobeen_private.public_primary_experience(uuid)'::regprocedure;
 card_signature regprocedure := coalesce(to_regprocedure('jobeen_private.legacy_jcard_data(uuid)'),
   'public.jobin_jcard_data(uuid)'::regprocedure);
 aggregate_body text := pg_get_functiondef(aggregate_signature);
 card_body text := pg_get_functiondef(card_signature);
 aggregate_gate constant text := 'and coalesce(v.personal_show_experience,true)';
 aggregate_anchor constant text := 'and not private.is_blocked(p.id,auth.uid())';
 years_start constant text := '''years'',coalesce((select floor(sum(';
 years_end constant text := 'periods),0),';
 years_gate constant text := '''years'',case when exists(select 1 from public.jcard_visibility visibility where visibility.owner_id=p.id and visibility.personal_show_experience is false) then null else coalesce((select floor(sum(';
begin
 alter table public.jcard_visibility add column if not exists personal_show_experience boolean not null default true;

 if strpos(aggregate_body,aggregate_gate)=0 then
  if cardinality(string_to_array(aggregate_body,aggregate_anchor))<>2 then
   raise exception 'Unexpected primary experience projection; review the deployed definition';
  end if;
  execute replace(aggregate_body,aggregate_anchor,aggregate_gate || chr(10) || '   ' || aggregate_anchor);
 end if;

 if strpos(card_body,years_gate)=0 then
  if cardinality(string_to_array(card_body,years_start))<>2 or cardinality(string_to_array(card_body,years_end))<>2
   or strpos(card_body,years_start)>=strpos(card_body,years_end) then
   raise exception 'Unexpected JCard years projection; review the deployed definition';
  end if;
  execute replace(replace(card_body,years_start,years_gate),years_end,'periods),0) end,');
 end if;
end
$privacy$;
