# Beyond The Scoreline Production System

A local-first Next.js MVP for managing a football storytelling YouTube channel from idea to publish.

## Local-only by default

This project is designed for personal local use first. After `npm install`, the app works offline in your browser with no Supabase project, no Vercel deployment, and no environment variables required.

The Supabase SDK is kept as an optional dependency for the future sync path. The normal dashboard does not import it, and local usage works without enabling Supabase. Use the normal `npm install` command because Next.js also installs platform-specific optional packages required for builds.

Your workspace is saved in browser `localStorage`, including:

- Video ideas
- Research notes and sources
- Script drafts
- Generated title options
- Thumbnail concepts and saved concepts
- Production history
- Publishing details
- Manual analytics inputs
- Last synced YouTube analytics snapshots, if you connect YouTube

Use the sidebar buttons to protect your work:

- **Backup Data** downloads a JSON backup of the full workspace.
- **Restore Data** imports a Beyond The Scoreline JSON backup back into local storage.

## Stack

- Next.js App Router
- TypeScript
- Tailwind CSS
- Browser localStorage for normal usage
- Optional local Google OAuth and YouTube APIs
- Optional future Supabase and Vercel support

## MVP Features

- Video idea database with categories, status tracking, search, and filters
- Script generator for 8-12 minute football storytelling videos
- Title generator with 20 CTR-focused, non-clickbait options
- Thumbnail planner with visual concepts and text ideas
- Production tracker from idea to uploaded to published
- Real YouTube analytics sync through Google OAuth
- Manual analytics fallback when YouTube is not connected
- Dashboard for subscribers, views, best/latest video, CTR, watch duration, views over time, and content pillar performance
- JSON backup and restore for local data portability

## Getting Started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Run the local app:

   ```bash
   npm run dev
   ```

3. Open the local URL shown by Next.js, usually:

   ```bash
   http://localhost:3000
   ```

No `.env.local` file is needed for normal local use.

## Optional YouTube Analytics Sync

The app can connect to your own YouTube channel and sync real analytics while keeping the workspace local. Tokens are encrypted into the ignored `.local/` directory and are not included in backups.

Create `.env.local` only when you want YouTube sync:

```bash
GOOGLE_CLIENT_ID=your-google-client-id
GOOGLE_CLIENT_SECRET=your-google-client-secret
GOOGLE_OAUTH_REDIRECT_URI=http://localhost:3000/api/youtube/auth/callback
YOUTUBE_ANALYTICS_START_DATE=2020-01-01
```

Then run `npm run dev`, open the Analytics view, click **Connect YouTube**, and use **Sync YouTube Analytics**.

See [docs/youtube-setup.md](docs/youtube-setup.md) for the Google Cloud project, YouTube Data API v3, YouTube Analytics API, OAuth credentials, environment variables, and local run steps.

## Backup And Restore

Click **Backup Data** in the sidebar to download a file like:

```text
beyond-the-scoreline-backup-2026-06-06.json
```

Click **Restore Data** and choose that JSON backup to replace the current local workspace with the saved one.

Keep backups outside the browser before clearing site data, switching machines, or reinstalling the project.

## Verification Commands

Run the local release gate:

```bash
npm run verify:release
```

Run the full local verification suite:

```bash
npm run verify:local
```

Run the static MVP contract check:

```bash
npm run verify:mvp
```

Run the JSON backup/export/import format check:

```bash
npm run verify:backup
```

Run the generator, duration, status, and analytics behavior check:

```bash
npm run verify:domain
```

Run the offline/localStorage runtime boundary check:

```bash
npm run verify:offline
```

Run the optional future Supabase/Vercel contract check without credentials:

```bash
npm run verify:cloud-readiness
```

Run a production build and smoke test the served app:

```bash
npm run verify:prod
```

`npm run build` clears the generated `.next` directory first. This keeps repeated local builds reliable on Windows and OneDrive-backed folders where old build files can occasionally remain locked.

Next.js may regenerate `next-env.d.ts` differently in dev and production build modes, so that file is intentionally ignored. Stable Next type references live in `types/next.d.ts`.

Capture desktop and mobile screenshots from the production app with a local Chrome or Edge install:

```bash
npm run qa:screenshots
```

Run a browser-driven workflow check that confirms local backup controls, creates an idea, generates script/title/thumbnail outputs, publishes it, saves manual analytics, opens the tracker and analytics views, and confirms local persistence after reload:

```bash
npm run qa:workflow
```

## Optional Future Supabase Sync

Supabase code is kept as a future feature path in `lib/supabase.ts`, `lib/supabase-repository.ts`, `supabase/schema.sql`, and `docs/supabase-setup.md`.

The SDK is listed in `optionalDependencies`, and the helper loads it dynamically only when `NEXT_PUBLIC_ENABLE_SUPABASE_SYNC=1` and Supabase credentials are configured.

When you are ready for cloud sync, create `.env.local` from `.env.example`, add:

```bash
NEXT_PUBLIC_ENABLE_SUPABASE_SYNC=1
NEXT_PUBLIC_SUPABASE_URL=your-project-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_TEST_EMAIL=confirmed-test-user@example.com
SUPABASE_TEST_PASSWORD=your-test-password
```

Then run:

```bash
npm run verify:supabase
```

To include that optional cloud check in the release gate:

```bash
VERIFY_CLOUD=1 npm run verify:release
```

## GitHub Portfolio Handoff

Before pushing publicly, run `npm run verify:release`, keep JSON backups outside Git, and follow [docs/github-portfolio.md](docs/github-portfolio.md). The repository is set up to ignore local build output, environment files, QA artifacts, and `beyond-the-scoreline-backup-*.json` exports.

## Project Map

See [docs/architecture.md](docs/architecture.md) for the folder structure and system design.
See [docs/implementation-roadmap.md](docs/implementation-roadmap.md) for the build plan.
See [docs/github-portfolio.md](docs/github-portfolio.md) for the local GitHub portfolio handoff.
See [docs/youtube-setup.md](docs/youtube-setup.md) for optional YouTube OAuth and analytics sync.
See [supabase/schema.sql](supabase/schema.sql) for the optional future database schema.
See [docs/supabase-setup.md](docs/supabase-setup.md) for optional Supabase setup.
See [docs/vercel-deployment.md](docs/vercel-deployment.md) for optional Vercel deployment.
See [docs/verification.md](docs/verification.md) for the requirement-by-requirement verification checklist.
See [docs/completion-audit.md](docs/completion-audit.md) for the current MVP completion audit.
