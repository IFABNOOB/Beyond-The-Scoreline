# GitHub Portfolio Handoff

Use this guide when you are ready to put Beyond The Scoreline on GitHub as a local-first portfolio project.

## 1. Verify The Local App

Run the release gate before your first commit:

```bash
npm run verify:release
```

This proves the local dashboard builds, stores data offline, exports and restores JSON backups, and passes the browser workflow QA.

## 2. Keep Private Data Out Of Git

The project ignores:

- `node_modules/`
- `.next/`
- `.env`, `.env*.local`
- `.vercel/`
- `.local/`
- `.qa-screenshots/`
- `.qa-workflow/`
- `beyond-the-scoreline-backup-*.json`

The `.gitattributes` file keeps text files on LF line endings for cleaner GitHub diffs across Windows and non-Windows environments.

Do not commit personal backup JSON files, Google OAuth tokens, Supabase credentials, Vercel project metadata, or generated build output.

## 3. Create The Local Git Repo

From the project folder:

```bash
git init
git add .
git commit -m "Initial Beyond The Scoreline MVP"
```

If Git asks for your identity, configure it once:

```bash
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
```

## 4. Push To GitHub

Create an empty GitHub repository named `beyond-the-scoreline`, then connect and push:

```bash
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/beyond-the-scoreline.git
git push -u origin main
```

## 5. Portfolio Positioning

In your GitHub repository description, use:

```text
Local-first football YouTube production dashboard built with Next.js, TypeScript, Tailwind CSS, JSON backup/restore, real YouTube analytics sync, and optional future Supabase sync.
```

Good README talking points:

- Local-first personal creator tool
- Football storytelling workflow from idea to published video
- Offline persistence through browser localStorage
- JSON backup and restore for portability
- Optional local YouTube OAuth sync for real channel analytics
- Optional future Supabase and Vercel path without making cloud services required
- Verification scripts for build, offline runtime, backup format, domain behavior, and rendered browser workflow

## 6. Optional Deployment Later

Vercel deployment is not needed for the personal MVP. When you decide to deploy publicly, use `docs/vercel-deployment.md` and keep Supabase disabled unless you are deliberately reviving cloud sync.
