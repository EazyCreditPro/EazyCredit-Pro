-- Read-only inspection. No user IDs, filenames, document contents or passwords.
select n.nspname as schema_name,c.relname as table_name,c.relrowsecurity as rls_enabled
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where (n.nspname='public' and c.relname in ('practice_records','ai_usage','personal_vault_activation'))
   or (n.nspname='storage' and c.relname='objects')
order by 1,2;
select schemaname,tablename,policyname,permissive,roles,cmd,qual,with_check
from pg_policies where (schemaname='public' and tablename in ('practice_records','ai_usage','personal_vault_activation'))
or (schemaname='storage' and tablename='objects') order by 1,2,3;
select id,public,file_size_limit,allowed_mime_types from storage.buckets
where id in ('client-documents','personal-vault-v60') order by id;
select table_schema,table_name,grantee,privilege_type
from information_schema.table_privileges
where table_schema='public' and table_name in ('practice_records','ai_usage','personal_vault_activation')
and grantee in ('anon','authenticated','PUBLIC') order by 1,2,3,4;
select routine_schema,routine_name,grantee,privilege_type
from information_schema.routine_privileges
where routine_schema='public' and routine_name in ('reserve_ai_request','personal_vault_allowed_v60')
order by 1,2,3;
