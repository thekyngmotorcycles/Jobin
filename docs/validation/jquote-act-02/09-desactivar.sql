-- Pausa reversible: no elimina tablas, versiones, consentimiento ni borradores.
\set ON_ERROR_STOP on
begin;
update private.jobin_jquote_rollout set mode='off' where singleton returning mode;
commit;
