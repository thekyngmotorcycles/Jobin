-- Candidate only. Requires the v4 CHECK. Apply in one transaction with separate hosted approval.
-- Gunmetal Edge remains valid for saved cards. Returning to the old client requires no SQL rollback.
-- Restore v4 only if neither new ID has been saved; preserving v5 keeps those cards intact.
alter table public.jobeen_jcard_backgrounds
 add constraint jobeen_jcard_backgrounds_background_id_v5_check
 check(background_id in ('original','classic-off-white','classic-mocha','classic-camel','classic-grey','classic-dove-grey','classic-navy','classic-blush','classic-dark-teal','classic-grey-blue','pearl-ripple','obsidian-silk','champagne-arc','graphite-wave','ivory-contour','rose-quartz','emerald-satin','silver-fog','bronze-dune','finish-nocturne','finish-neon-carbon','finish-pearl-paper','finish-pink-wave','finish-black-roses','finish-silver-royal','finish-golden-wave','finish-black-gold','finish-chrome-wave','finish-black-titanium','paper-light','paper-dark','paper-linen','paper-kraft','paper-sand','paper-slate','plastic-frost-clear','plastic-gloss-white','plastic-smoke-black','plastic-satin-blue','plastic-brushed-polymer','metal-brushed-silver','metal-graphite','metal-titanium-gold','metal-black-satin','metal-gunmetal-edge','metal-brushed-copper','metal-rose-gold')),
 drop constraint jobeen_jcard_backgrounds_background_id_v4_check;
