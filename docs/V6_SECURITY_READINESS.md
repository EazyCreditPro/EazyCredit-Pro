# EazyCredit Pro V6.0 — security foundation / preview

This branch does not authorize real data in the existing practice tools. The personal PDF vault is isolated from the existing database records, document bucket, dispute generator and AI endpoints. Production main and practice data remain unchanged until a separate review and merge.

## Source audit and gaps
- The V5.0 frontend implements TOTP MFA, memory-only session state, a 15-minute idle sign-out, escaped UI rendering, and a same-origin script CSP. The existing server AI route verifies the owner and reserves quota; it sends fixed fictional examples rather than pasted credit report text.
- The repo does **not** prove what is actually installed in Supabase: RLS, storage visibility, signup settings, database grants, quotas, or backup/deletion settings. These must be checked in the dashboard and tested with synthetic accounts. Vercel configuration alone is not evidence that deployed headers are active.
- Practice data is saved as whole JSON snapshots (avoid concurrent editing); existing document paths encode client aliases. Do not upload real personal information to those old modules.
- The new vault requires both an explicit owner activation row and a verified MFA session. The SQL only creates the structure; no one is enabled automatically.
- The vault encrypts each PDF and its filename on the device with PBKDF2-SHA-256 (600,000 iterations, random 16-byte salt), AES-256-GCM (random 12-byte IV, authenticated version header), using Web Crypto. The server gets ciphertext, owner UUID, bureau category, size and upload date. This is not a guarantee of protection against a compromised device, malicious app script, stolen/unlocked session, or weak passphrase. Browser memory is not guaranteed to be erased.
- No PDF parsing, OCR, AI transmission, real disputes, multi-client sharing, or business billing is enabled by this change. An encrypted download requires the same application format and passphrase; plaintext downloads must be protected separately. No passphrase recovery is possible. Backup retention is independent of deletion from the live bucket.

## Before enabling the vault
1. Keep production V5.0 running. Create a separate staging Supabase project and staging Vercel deployment, configure the frontend and backend for staging (do not reuse production credentials). Verify the existing practice workflow with synthetic data.
2. Inspect the actual production and staging configuration with `docs/security-audit-v60.sql` (read only). Check auth signup disabled; MFA enforced by restrictive database and object policies. Confirm no public document bucket, no service-role/private secrets in the frontend/GitHub, secure deployed headers, and no broad permissive or bypass routines. Review the actual quota RPC with an administrator; its definition isn't part of this repository.
3. Apply `supabase/migrations/20261225_personal_vault.sql` first in staging. No owner is activated. Confirm the bucket is private, MIME type restricted, and object size limit present.
4. Use only synthetic PDFs and two synthetic users with MFA for authorization testing. A staging administrator can activate one approved synthetic owner using the SQL below (replace the UUID placeholder with that synthetic user's actual staging UID). Do not commit identifiers or screenshots of tokens.
5. Verify the following in the browser and via direct authenticated storage/database requests (not just hidden UI). Capture sanitized pass/fail results:
   - Anonymous: cannot list/read/upload/delete in the new bucket; direct public URL fails.
   - AAL1: no activation read, no vault list/upload/read/delete even with a valid owner ID.
   - AAL2 owner A, disabled/unactivated: upload and read denied.
   - AAL2 owner A, activated: upload encrypted synthetic PDF, list, decrypt with correct passphrase, download encrypted copy, delete it; wrong passphrase and modified ciphertext fail. Confirm raw stored object has ECV1 magic, not PDF magic, and filename is opaque.
   - AAL2 owner B, activated: cannot list/read/delete/upload into A's folder or change/copy/move an existing vault object. Owner B's own synthetic file is accessible to B.
   - Confirm the same denials with direct APIs; attempts to insert or update activation from ordinary authenticated clients fail. Confirm blocked update/move/overwrite attempts and unchanged practice bucket behavior.
   - Sign out, idle timeout, navigation during upload/download, mobile Safari, 10 MB limit, corrupted files, failed network, reload, and no plaintext content or passphrase seen in request payloads. Browser memory and operating-system downloads remain outside server-side guarantees.
6. Review backups, incident response, access logs and retention/deletion expectations. Obtain independent security review before real private documents are stored. Do not activate the production owner until these tests pass.
7. Only after approval, apply the reviewed migration and activation to production and deploy the reviewed V6 branch. Continue to use actual reports ONLY in the vault, not in practice client uploads or sample AI.
   
Admin activation example (never run as a normal user; use only after verified checks, never paste actual UUID into the repository):
```sql
insert into public.personal_vault_activation(owner_id, enabled, reviewed_at)
values ('REPLACE_WITH_VERIFIED_OWNER_UUID', true, now());
```
For an existing activation record, the admin can set enabled=true and reviewed_at=now() after re-verification. Set enabled=false to suspend all access through this app. Do not delete activation if it would strand required downloads; plan recovery with the administrator.

## Local verification
```sh
node --check app.js
node --check personal-vault.js
node --test tests/vault.test.cjs
```
These checks test cryptography and integration, not Supabase or Vercel deployment security. SQL must be validated in staging.

References:
- https://supabase.com/docs/guides/auth/auth-mfa
- https://supabase.com/docs/guides/storage/security/access-control
- https://supabase.com/docs/guides/storage/buckets/fundamentals
