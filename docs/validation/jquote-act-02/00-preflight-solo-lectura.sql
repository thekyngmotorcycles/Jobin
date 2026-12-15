-- Candidato: no ejecutado en Supabase alojado. No modifica datos, esquemas ni configuración.
select current_database() as base, current_setting('server_version') as postgres;
select to_regclass('auth.sessions') as auth_sessions,
       to_regprocedure('auth.uid()') as auth_uid,
       to_regprocedure('auth.jwt()') as auth_jwt,
       to_regclass('public.profiles') as profiles,
       to_regclass('public.organizations') as organizations,
       to_regclass('public.account_preferences') as preferences,
       to_regclass('public.blocks') as blocks;
select n.nspname as esquema,c.relname as objeto,c.relrowsecurity as rls
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='private' and c.relname ~ '^jobin_(quote_|jquote_|service_case|service_request_preferences)'
order by 1,2;
select n.nspname as esquema,p.oid::regprocedure as firma,p.prosecdef as elevated,
       has_function_privilege('authenticated',p.oid,'EXECUTE') as authenticated,
       has_function_privilege('anon',p.oid,'EXECUTE') as anon,
       has_function_privilege('service_role',p.oid,'EXECUTE') as service_role
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname in ('public','private') and p.proname ~ '^jobin_(quote_|jquote_|service_case|service_receiving)'
order by 1,2;
