-- Additive catalog extension only. Existing IDs, rows, grants and RLS remain intact.
-- Hosted application requires separate owner authorization.
alter table public.jobeen_jcard_backgrounds
 add constraint jobeen_jcard_backgrounds_background_id_v2_check
 check(background_id in ('original','classic-off-white','classic-mocha','classic-camel','classic-grey','classic-dove-grey','classic-navy','classic-blush','classic-dark-teal','classic-grey-blue','pearl-ripple','obsidian-silk','champagne-arc','graphite-wave','ivory-contour','rose-quartz','emerald-satin','silver-fog','bronze-dune','finish-nocturne','finish-neon-carbon','finish-pearl-paper','finish-pink-wave','finish-black-roses','finish-silver-royal','finish-golden-wave','finish-black-gold','finish-chrome-wave','finish-black-titanium','paper-light','paper-dark'));
alter table public.jobeen_jcard_backgrounds
 drop constraint jobeen_jcard_backgrounds_background_id_check;
