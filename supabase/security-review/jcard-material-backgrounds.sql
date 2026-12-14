-- Candidate only; apply AFTER separate owner approval in hosted Supabase.
-- Requires jcard-paper-backgrounds.sql (v2 check). Existing IDs and rows stay valid.
-- Execute in one transaction (CI already wraps the full integration suite).
-- No RLS, grants, RPC, ownership or data changes.
alter table public.jobeen_jcard_backgrounds
 add constraint jobeen_jcard_backgrounds_background_id_v3_check
 check(background_id in ('original','classic-off-white','classic-mocha','classic-camel','classic-grey','classic-dove-grey','classic-navy','classic-blush','classic-dark-teal','classic-grey-blue','pearl-ripple','obsidian-silk','champagne-arc','graphite-wave','ivory-contour','rose-quartz','emerald-satin','silver-fog','bronze-dune','finish-nocturne','finish-neon-carbon','finish-pearl-paper','finish-pink-wave','finish-black-roses','finish-silver-royal','finish-golden-wave','finish-black-gold','finish-chrome-wave','finish-black-titanium','paper-light','paper-dark','paper-sand','paper-slate','plastic-frost-clear','plastic-gloss-white','plastic-smoke-black','plastic-satin-blue','plastic-brushed-polymer','metal-brushed-silver','metal-graphite','metal-titanium-gold','metal-black-satin','metal-gunmetal-edge'));
alter table public.jobeen_jcard_backgrounds
 drop constraint jobeen_jcard_backgrounds_background_id_v2_check;
