-- Candidate only. Run inside one transaction after separate hosted approval.
-- Requires the v3 CHECK from jcard-material-backgrounds.sql.
-- Restoring the previous app needs no SQL rollback: v4 still accepts all v3 IDs.
-- The v3 CHECK cannot be restored while Linen or Kraft selections exist.
alter table public.jobeen_jcard_backgrounds
 add constraint jobeen_jcard_backgrounds_background_id_v4_check
 check(background_id in ('original','classic-off-white','classic-mocha','classic-camel','classic-grey','classic-dove-grey','classic-navy','classic-blush','classic-dark-teal','classic-grey-blue','pearl-ripple','obsidian-silk','champagne-arc','graphite-wave','ivory-contour','rose-quartz','emerald-satin','silver-fog','bronze-dune','finish-nocturne','finish-neon-carbon','finish-pearl-paper','finish-pink-wave','finish-black-roses','finish-silver-royal','finish-golden-wave','finish-black-gold','finish-chrome-wave','finish-black-titanium','paper-light','paper-dark','paper-linen','paper-kraft','paper-sand','paper-slate','plastic-frost-clear','plastic-gloss-white','plastic-smoke-black','plastic-satin-blue','plastic-brushed-polymer','metal-brushed-silver','metal-graphite','metal-titanium-gold','metal-black-satin','metal-gunmetal-edge'));
alter table public.jobeen_jcard_backgrounds
 drop constraint jobeen_jcard_backgrounds_background_id_v3_check;
