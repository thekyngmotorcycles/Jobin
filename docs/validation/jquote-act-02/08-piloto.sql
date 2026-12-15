-- Ejecutar solo tras autorización del entorno y de dos cuentas sintéticas distintas.
-- psql -v cliente_id=UUID -v proveedor_id=UUID -f 08-piloto.sql
\set ON_ERROR_STOP on
begin;
lock table private.jobin_jquote_rollout in exclusive mode;
select exists(select 1 from private.jobin_jquote_rollout where singleton and mode='off')
 and :'cliente_id'::uuid <> :'proveedor_id'::uuid as abrir_desde_off \gset
\if :abrir_desde_off
delete from private.jobin_jquote_pilot_accounts;
insert into private.jobin_jquote_pilot_accounts(profile_id)
values (:'cliente_id'::uuid),(:'proveedor_id'::uuid);
update private.jobin_jquote_rollout set mode='pilot' where singleton and mode='off' returning mode;
commit;
\else
do $$begin raise exception 'JQuote: piloto requiere modo off y dos cuentas distintas'; end$$;
\endif
