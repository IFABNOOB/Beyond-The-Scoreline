# Vercel Deployment

This is optional for the local-first MVP. You can run the app as a personal portfolio project with `npm run dev` and JSON backups without deploying to Vercel.

## 1. Import The Repo

Create a new Vercel project and import this repository.

Vercel should detect Next.js automatically. The included `vercel.json` pins:

- Install command: `npm install`
- Build command: `npm run build`
- Dev command: `npm run dev`

## 2. Add Environment Variables Only If You Enable Supabase Later

In Vercel Project Settings > Environment Variables, add:

```bash
NEXT_PUBLIC_ENABLE_SUPABASE_SYNC=1
NEXT_PUBLIC_SUPABASE_URL=your-project-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

Add them for Production, Preview, and Development only if you want deployments to use the future Supabase sync path.

## 3. Deploy

Push the repository to GitHub and let Vercel build it.

Before launch, confirm:

- `npm run lint` passes locally
- `npm run build` passes locally
- `npm run verify:local` passes locally
- `npm run verify:release` passes locally
- `npm run verify:prod` passes locally
- `npm run qa:screenshots` captures desktop and mobile screenshots without layout breakage
- `npm run qa:workflow` passes locally against the production app
- Backup Data downloads a JSON backup
- Restore Data imports a JSON backup
- Generated scripts, titles, and thumbnail concepts persist after refresh

Before enabling future Supabase sync, also confirm:

- `VERIFY_CLOUD=1 npm run verify:release` passes with a confirmed Supabase test user
- `npm run verify:supabase` passes with a confirmed Supabase test user
- `supabase/schema.sql` has been run in Supabase

## 4. Suggested Production Settings

- Keep local backup/restore available even after adding cloud sync.
- Enable email confirmation in Supabase Auth before public-facing cloud deployments.
- Add your Vercel domain to Supabase Auth URL configuration when cloud sync is active.
