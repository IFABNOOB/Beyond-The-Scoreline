# Beyond The Scoreline Architecture

## Product Objective

Beyond The Scoreline needs a repeatable production system for football storytelling videos: capture ideas, turn the strongest ones into scripts, prepare titles and thumbnails, track production progress, and review publishing performance.

## Application Architecture

The MVP is a single Next.js app with a local-first data layer and optional future Supabase modules.

```text
Beyond-The-Scoreline/
  app/
    api/youtube/
      auth/callback/route.ts
      auth/start/route.ts
      disconnect/route.ts
      status/route.ts
      sync/route.ts
    globals.css
    layout.tsx
    page.tsx
  components/
    workspace-app.tsx
  docs/
    assets/
      bts-dashboard-concept.png
    architecture.md
    implementation-roadmap.md
    supabase-setup.md
    vercel-deployment.md
    youtube-setup.md
  lib/
    analytics.ts
    generators.ts
    seed-data.ts
    supabase-repository.ts
    storage.ts
    supabase.ts
    types.ts
    workspace.ts
    youtube-api.ts
    youtube-oauth.ts
  public/
    pitch-grid.svg
  scripts/
    capture-ui-screenshots.mjs
    verify-local-suite.mjs
    verify-release.mjs
    verify-backup-format.mjs
    verify-browser-workflow.mjs
    verify-cloud-readiness.mjs
    verify-domain-behavior.mjs
    verify-mvp.mjs
    verify-offline-runtime.mjs
    verify-production-smoke.mjs
    verify-supabase-live.mjs
  supabase/
    schema.sql
  .env.example
  .gitignore
  eslint.config.mjs
  next.config.ts
  package.json
  postcss.config.js
  tailwind.config.ts
  tsconfig.json
  vercel.json
```

The current UI concept reference is stored at `docs/assets/bts-dashboard-concept.png`.

## Feature Modules

### Video Idea Database

Stores topics, category, production stage, creator angle, research notes, source links, priority, and performance once published. Search is supported locally in the MVP, with a Postgres full-text search path kept in the optional Supabase schema for a future cloud-sync version.

Research notes and sources live on the idea record in the MVP so the creator can move quickly from topic selection to script drafting without managing a separate research database.

### Script Generator

Generates a structured first draft for 8-12 minute videos:

- Hook
- Introduction
- Body beats
- Conclusion

The MVP uses deterministic templates so the workflow works without an AI key. Duration is clamped to the requested 8-12 minute range, and research notes/sources are folded into the body beats so scripts reflect the creator's research file. Later versions can replace the generator functions with a model-backed service while keeping the same UI.

### Title Generator

Generates 20 titles per topic, focused on curiosity, consequence, timeline, stakes, and football context without misleading clickbait.

### Thumbnail Planner

Creates concepts with:

- Visual direction
- Emotional angle
- Text ideas
- Composition notes

### Production Tracker

Tracks every idea through:

1. Idea
2. Research
3. Script
4. Voiceover
5. Editing
6. Thumbnail
7. Uploaded
8. Published

Stage changes are also captured as production history events so the creator can see how an idea moved through the pipeline. In the local MVP, these events are stored with each idea and included in JSON backups.

Uploaded videos can store a YouTube URL before publication. Published videos can store a YouTube URL and publish date from the selected idea inspector, or be matched automatically during a YouTube sync.

### Analytics Dashboard

Summarizes:

- Total subscribers
- Total views
- Best performing video
- Latest published video
- Average CTR
- Average watch duration
- Views over time
- Performance by content pillar

There are no fake analytics in the dashboard. Metrics come from one of two clearly labeled sources:

- **Synced** data from the YouTube Data API and YouTube Analytics API
- **Manual** data entered in the selected idea inspector when YouTube is not connected

## Data Strategy

Browser `localStorage` is the source of truth for normal personal usage. The `VideoIdea` domain model stores ideas, scripts, titles, thumbnail concepts, research notes, production history, publishing details, manual metrics, synced YouTube metrics, and YouTube video matches in one workspace state.

Workspace rules that should not be tied to rendering live in `lib/workspace.ts`: idea creation, search/filter logic, production transitions, source parsing, and analytics input sanitizing. Keeping those rules outside the React component makes the MVP easier to extend with cloud sync, AI services, or a calendar later.

The sidebar includes **Backup Data** and **Restore Data** controls. Backup exports a versioned JSON file containing the full workspace and last synced analytics snapshots, and restore imports that JSON back into local storage. Google OAuth tokens are not part of the JSON backup.

## YouTube Integration

The YouTube integration is local-first and optional:

- `lib/youtube-oauth.ts` handles Google OAuth URLs, token exchange, refresh, and encrypted local token storage.
- `lib/youtube-api.ts` fetches channel details, upload metadata, video statistics, video analytics, and daily views.
- `app/api/youtube/*` route handlers keep tokens on the server side of the local Next.js app.
- `.local/youtube-token.enc.json` stores encrypted OAuth tokens for local development.
- `.local/youtube-token-key` stores the generated local encryption key when `YOUTUBE_TOKEN_ENCRYPTION_KEY` is not set.

The client only receives sanitized channel/video analytics responses. It stores matched analytics snapshots in `localStorage` so the dashboard remains useful after a sync and still works when disconnected.

Supabase code is retained as an optional future feature path in `lib/supabase.ts`, `lib/supabase-repository.ts`, and `supabase/schema.sql`. The SDK is listed in `optionalDependencies`, and the helper loads it dynamically only when `NEXT_PUBLIC_ENABLE_SUPABASE_SYNC=1` and credentials are configured, so cloud sync does not become active during normal local use.

Future Supabase tables use:

- `bigint generated always as identity` primary keys
- `auth.uid()` based row-level security
- indexed foreign keys
- generated `tsvector` search columns for fast idea search
- `updated_at` triggers for editable records

## Deployment Strategy

The app can be run as a local portfolio project without deployment:

- Run `npm install`
- Run `npm run dev`
- Use Backup Data and Restore Data for portability
- Run `npm run verify:release` for the local release gate

Optional Vercel/Supabase deployment remains possible later:

- Add `NEXT_PUBLIC_ENABLE_SUPABASE_SYNC=1` and Supabase environment variables in Vercel project settings
- Deploy from GitHub
- Run schema migrations in Supabase before production use
- Use `vercel.json` for consistent install, dev, and build commands
- Use `npm run verify:prod` for a local production build and HTTP smoke test
- Use `npm run verify:cloud-readiness` to prove the optional future Supabase/Vercel contract without credentials
- Use `npm run qa:screenshots` to capture desktop and mobile screenshots from the production app
- Use `npm run qa:workflow` to drive the core creator workflow in a real browser and confirm local persistence after reload
- Use `npm run verify:local` to run the local evidence suite with a shared production build
- Use `npm run verify:supabase` with a confirmed test account to prove authenticated Supabase CRUD and RLS access when cloud sync is revived
- Use `VERIFY_CLOUD=1 npm run verify:release` to include optional cloud verification

## Future Architecture

Phase 2 can add authenticated workspaces, AI generation services, editorial calendars, collaboration, asset storage, and automated performance reports without replacing the MVP structure.
