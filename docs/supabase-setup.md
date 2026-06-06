# Supabase Setup

Supabase is not required for normal local use. The current MVP stores data in browser localStorage and uses JSON backup/restore. Treat this guide as the future cloud-sync path.

The Supabase SDK is an optional dependency and the normal dashboard does not import it. Use the normal `npm install` command because Next.js also installs platform-specific optional packages required for builds.

## 1. Create The Project

Create a new Supabase project, then open the SQL editor.

Run:

```sql
-- Paste the contents of supabase/schema.sql here.
```

The schema creates:

- Auth-linked profiles
- Video ideas
- Script drafts
- Title options
- Thumbnail concepts
- Production events
- Analytics snapshots
- Row-level security policies
- Search and foreign-key indexes

## 2. Get Environment Variables

In Supabase, open Project Settings > API and copy:

- Project URL
- Anon public key

Add them to `.env.local`:

```bash
NEXT_PUBLIC_ENABLE_SUPABASE_SYNC=1
NEXT_PUBLIC_SUPABASE_URL=your-project-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

For live verification, also add a confirmed Supabase Auth test user:

```bash
SUPABASE_TEST_EMAIL=creator-test@example.com
SUPABASE_TEST_PASSWORD=your-test-password
```

## 3. Future App Integration

The Supabase repository code is kept in `lib/supabase-repository.ts`, but the normal dashboard no longer imports it. When cloud sync is revived, wire the repository behind `NEXT_PUBLIC_ENABLE_SUPABASE_SYNC=1`, then add sign-in and account creation UI.

Before wiring UI back in, run the static cloud-readiness check:

```bash
npm run verify:cloud-readiness
```

This does not need credentials. It checks the feature flag boundary, schema tables, RLS policies, repository functions, live verification harness, and Vercel command config.

## 4. Verify Live Supabase Persistence

After the schema has been run and the test user can sign in, run:

```bash
npm run verify:supabase
```

The script signs in as the test user, creates a temporary video idea, writes related script, title, thumbnail, production event, and analytics rows, updates publishing details, reads the rows back through row-level security, then deletes the temporary idea.

## 5. Local-only Mode

The app uses browser localStorage for normal usage, whether or not Supabase credentials exist. Use **Backup Data** and **Restore Data** to move the workspace between machines or recover from browser data clearing.

## 6. Production Notes

- Keep the anon key public. It is designed for browser use and protected by RLS.
- Do not add the service role key to the frontend.
- Re-run `supabase/schema.sql` after schema changes. It is written to be safe for repeated runs.
