# Verification Checklist

Use this checklist before treating the local-first MVP as ready for personal use or a GitHub portfolio push.

## Local MVP Evidence

Run:

```bash
npm run verify:local
```

This command checks:

- MVP files, docs, local storage, backup/restore, optional schema, and feature contracts
- JSON backup/export/import format check
- Generator, duration, production status, and analytics behavior checks
- Offline runtime boundary and localStorage load/save/reset checks
- Optional future cloud contract check without credentials
- Optional Supabase SDK dependency and dynamic-loader boundary
- GitHub portfolio handoff guidance and backup-file ignore rule
- `.next` build-cache cleanup before production builds
- Stable tracked Next type declarations while generated `next-env.d.ts` stays ignored
- ESLint
- TypeScript
- Production build
- Production HTTP smoke test
- Browser workflow QA in Chrome or Edge
- Desktop and mobile screenshot capture

The browser workflow confirms the backup controls, creates a local idea, moves it from Idea to Research in the Production Tracker, generates a script, generates 20 title options, generates thumbnail concepts, saves manual analytics, publishes the video, checks tracker and analytics views, and confirms the idea survives a reload.

## Requirement Evidence Map

| Requirement | Local evidence |
| --- | --- |
| Next.js, TypeScript, Tailwind | `npm run build`, `npx tsc --noEmit`, `app/`, `components/`, `tailwind.config.ts` |
| Local-only usage | `components/workspace-app.tsx`, `lib/storage.ts`, `README.md`, `npm run verify:offline`, `npm run verify:mvp` |
| Supabase optional future path | `lib/supabase.ts`, `lib/supabase-repository.ts`, `supabase/schema.sql`, `optionalDependencies`, `NEXT_PUBLIC_ENABLE_SUPABASE_SYNC`, `npm run verify:cloud-readiness` |
| Optional YouTube sync | `lib/youtube-oauth.ts`, `lib/youtube-api.ts`, `app/api/youtube/*`, `docs/youtube-setup.md`, Analytics view |
| Vercel optional deployment readiness | `vercel.json`, `npm run verify:prod`, `docs/vercel-deployment.md` |
| Video idea database | `npm run qa:workflow`, `Video Idea Database` view |
| Save ideas | `npm run verify:offline`, `npm run qa:workflow` creates an idea and confirms reload persistence |
| Save scripts, titles, thumbnails, research notes, production history, manual analytics, and synced snapshots locally | `lib/storage.ts`, `components/workspace-app.tsx`, `npm run qa:workflow` |
| Backup Data | `lib/storage.ts`, `Backup Data` button, `npm run verify:backup`, `npm run qa:workflow` |
| Restore Data | `lib/storage.ts`, rendered Restore Data file input, `npm run verify:backup`, `npm run qa:workflow` restores the downloaded JSON backup |
| Categorize, status, search/filter | `components/workspace-app.tsx`, `lib/workspace.ts`, `npm run verify:domain`, `npm run qa:workflow` verifies rendered search, category, and status filters |
| Script generator | `npm run verify:domain`, `npm run qa:workflow` verifies hook, introduction, body, and conclusion render |
| 8-12 minute scripts | `lib/duration.ts`, `lib/generators.ts`, `npm run verify:domain`, `npm run verify:mvp` |
| 20 title options | `npm run verify:domain`, `npm run qa:workflow` verifies 20 generated title rows and selected-title state |
| Thumbnail concepts and text ideas | `npm run verify:domain`, `npm run qa:workflow` verifies generated thumbnail concepts and save-toggle state |
| Production tracker stages | `lib/types.ts`, `Production Tracker`, `npm run verify:domain`, `npm run qa:workflow` verifies the rendered Move control advances an idea and records the history event |
| Analytics dashboard | `npm run verify:domain`, `npm run qa:workflow` verifies saved manual views, CTR, watch duration, source labels, and published video rows appear in analytics |
| Real YouTube analytics path | `docs/youtube-setup.md`, `app/api/youtube/sync/route.ts`, `lib/youtube-api.ts` |
| Manual fallback labels | `components/workspace-app.tsx`, `Manual Analytics Fallback`, `Manual`, `Synced` |
| Mobile responsive UI | `npm run qa:screenshots`, `.qa-screenshots/mobile.png` |
| Clean modern UI | `docs/assets/bts-dashboard-concept.png`, `.qa-screenshots/desktop.png`, `.qa-screenshots/mobile.png` |
| Scalable architecture | `lib/workspace.ts`, `lib/analytics.ts`, `lib/generators.ts`, `lib/storage.ts`, `npm run verify:domain`, `npm run verify:mvp` |
| Beginner-friendly setup | `README.md`, `.env.example`, `docs/supabase-setup.md`, `docs/vercel-deployment.md` |
| GitHub portfolio readiness | `docs/github-portfolio.md`, `.gitignore`, `README.md`, `npm run verify:mvp` |

## Optional Future Cloud Evidence

Run this static optional future cloud contract check whenever the schema or repository changes:

```bash
npm run verify:cloud-readiness
```

This does not need a Supabase project. It checks that Supabase stays out of normal local usage while the optional SDK dependency, dynamic loader, future schema, RLS policies, repository mapping, live verifier, environment flag, and Vercel config remain coherent.

Run this only after deliberately enabling future Supabase sync with `.env.local` values and a confirmed test user:

```bash
npm run verify:supabase
```

This signs in through Supabase Auth, creates a temporary video idea, writes script/title/thumbnail/production-event/analytics rows through row-level security, updates publishing details, reads the rows back, then deletes the temporary idea.

This is optional future cloud-sync proof. The local-first MVP does not require it.

## Release Gate

Run this for the local-first release gate:

```bash
npm run verify:release
```

This runs the full local suite. To include optional future cloud verification, run:

```bash
VERIFY_CLOUD=1 npm run verify:release
```
