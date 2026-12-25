-- Apply in a staging Supabase project first. Creates an isolated private vault.
-- No real documents, activation records, or changes to practice_records.
begin;
create table public.personal_vault_activation (
  owner_id uuid primary key references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  reviewed_at timestamptz
);
alter table public.personal_vault_activation enable row level security;
revoke all on table public.personal_vault_activation from public, anon, authenticated;
grant select on table public.personal_vault_activation to authenticated;
create policy vault_activation_owner_read on public.personal_vault_activation
 for select to authenticated using (
  owner_id=(select auth.uid()) and (select auth.jwt()->>'aal')='aal2'
 );
-- Only an administrator can create/enable an activation. The helper exposes
-- a boolean for the calling identity, never activation rows for other users.
create function public.personal_vault_allowed_v60()
 returns boolean language sql stable security definer set search_path = ''
 as $$
 select coalesce((select auth.jwt()->>'aal')='aal2',false)
   and exists(select 1 from public.personal_vault_activation a
              where a.owner_id=(select auth.uid()) and a.enabled and a.reviewed_at is not null);
 $$;
revoke all on function public.personal_vault_allowed_v60() from public;
grant execute on function public.personal_vault_allowed_v60() to anon, authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values ('personal-vault-v60','personal-vault-v60',false,10487808,array['application/octet-stream']);
-- Restrictive: defense against broader existing permissive storage policies.
-- Does not change visibility/access rules of other buckets.
create policy personal_vault_guard_v60 on storage.objects
 as restrictive for all to anon, authenticated
 using (
   bucket_id is distinct from 'personal-vault-v60'
   or ((select public.personal_vault_allowed_v60())
       and (storage.foldername(name))[1]=(select auth.uid()::text)
       and array_length(storage.foldername(name),1)=1
       and storage.filename(name) ~ '^(experian|equifax|transunion|other)-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.ecv$')
 )
 with check (
   bucket_id is distinct from 'personal-vault-v60'
   or ((select public.personal_vault_allowed_v60())
       and (storage.foldername(name))[1]=(select auth.uid()::text)
       and array_length(storage.foldername(name),1)=1
       and storage.filename(name) ~ '^(experian|equifax|transunion|other)-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.ecv$')
 );
-- Block moves, overwrites, or updates involving this vault even if an existing
-- permissive UPDATE policy would otherwise grant access. Delete/reupload instead.
create policy personal_vault_no_update_v60 on storage.objects
 as restrictive for update to anon, authenticated
 using (bucket_id is distinct from 'personal-vault-v60')
 with check (bucket_id is distinct from 'personal-vault-v60');

create policy personal_vault_read_v60 on storage.objects
 for select to authenticated using (
 bucket_id='personal-vault-v60' and (select public.personal_vault_allowed_v60())
 and (storage.foldername(name))[1]=(select auth.uid()::text));
create policy personal_vault_insert_v60 on storage.objects
 for insert to authenticated with check (
 bucket_id='personal-vault-v60' and (select public.personal_vault_allowed_v60())
 and (storage.foldername(name))[1]=(select auth.uid()::text));
create policy personal_vault_delete_v60 on storage.objects
 for delete to authenticated using (
 bucket_id='personal-vault-v60' and (select public.personal_vault_allowed_v60())
 and (storage.foldername(name))[1]=(select auth.uid()::text));
commit;
-- Intentionally no activation INSERT. Admin must verify and enable only the
-- intended owner using the separate documented, explicit activation step.
