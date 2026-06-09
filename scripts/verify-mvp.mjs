import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

const checks = [
  fileExists("app/page.tsx"),
  fileExists("app/layout.tsx"),
  fileExists("app/globals.css"),
  fileExists("components/workspace-app.tsx"),
  fileExists(".env.example"),
  fileExists(".gitattributes"),
  fileExists(".gitignore"),
  fileExists("lib/supabase-repository.ts"),
  fileExists("lib/duration.ts"),
  fileExists("lib/workspace.ts"),
  fileExists("types/next.d.ts"),
  fileExists("supabase/schema.sql"),
  fileExists("vercel.json"),
  fileExists("docs/architecture.md"),
  fileExists("docs/completion-audit.md"),
  fileExists("docs/github-portfolio.md"),
  fileExists("docs/implementation-roadmap.md"),
  fileExists("docs/supabase-setup.md"),
  fileExists("docs/verification.md"),
  fileExists("docs/vercel-deployment.md"),
  fileExists("docs/youtube-setup.md"),
  fileExists("lib/youtube-api.ts"),
  fileExists("lib/youtube-oauth.ts"),
  fileExists("app/api/youtube/auth/start/route.ts"),
  fileExists("app/api/youtube/auth/callback/route.ts"),
  fileExists("app/api/youtube/status/route.ts"),
  fileExists("app/api/youtube/sync/route.ts"),
  fileExists("app/api/youtube/disconnect/route.ts"),
  fileExists("scripts/clean-next-cache.mjs"),
  fileExists("scripts/capture-ui-screenshots.mjs"),
  fileExists("scripts/verify-browser-workflow.mjs"),
  fileExists("scripts/verify-backup-format.mjs"),
  fileExists("scripts/verify-cloud-readiness.mjs"),
  fileExists("scripts/verify-domain-behavior.mjs"),
  fileExists("scripts/verify-offline-runtime.mjs"),
  fileExists("scripts/verify-local-suite.mjs"),
  fileExists("scripts/verify-production-smoke.mjs"),
  fileExists("scripts/verify-release.mjs"),
  fileExists("scripts/verify-supabase-live.mjs"),
  packageHas("next"),
  packageHas("react"),
  packageHas("typescript", "devDependencies"),
  packageHas("tailwindcss", "devDependencies"),
  packageHas("@supabase/supabase-js", "optionalDependencies"),
  packageScriptHas("build", "scripts/clean-next-cache.mjs"),
  sourceHas(".gitattributes", [
    "* text=auto eol=lf",
    "*.png binary"
  ]),
  sourceHas(".gitignore", [
    "node_modules/",
    ".next/",
    ".env*.local",
    "next-env.d.ts",
    ".vercel/",
    ".local/",
    ".qa-screenshots/",
    ".qa-workflow/",
    "beyond-the-scoreline-backup-*.json"
  ]),
  sourceHas("components/workspace-app.tsx", [
    "Video Idea Database",
    "idea-search-input",
    "category-filter-select",
    "status-filter-select",
    "new-idea-category-select",
    "Script Generator",
    "Title Generator",
    "Thumbnail Planner",
    "Production Tracker",
    "Production History",
    "Analytics Dashboard",
    "analytics-views-stat",
    "analytics-subscribers-stat",
    "analytics-average-duration-stat",
    "analytics-ctr-stat",
    "YouTube Tracking",
    "Sync YouTube Analytics",
    "YouTube Video Matching",
    "Manual Analytics Fallback",
    "Last synced at",
    "Synced from YouTube",
    "handleAddIdea",
    "handleGenerateScript",
    "handleGenerateTitles",
    "handleGenerateThumbnails",
    "data-selected",
    "data-saved",
    "thumbnail-save-button",
    "tracker-select-button",
    "tracker-move-button",
    "selected-idea-panel",
    "handleMetricsSave",
    "handlePublishingChange",
    "handleSyncYouTubeAnalytics",
    "handleMatchYouTubeVideo",
    "applyProductionTransition",
    "Publishing Details",
    "Published URL",
    "Published Date",
    "Research Notes",
    "Research notes updated",
    "Sources",
    "Research sources updated",
    "parseSourceLines",
    "Local workspace",
    "Backup Data",
    "Restore Data",
    "restore-data-button",
    "restore-data-input",
    "handleBackupData",
    "handleRestoreData",
    "serializeWorkspaceBackup",
    "parseWorkspaceBackup"
  ]),
  sourceOmits("components/workspace-app.tsx", [
    "@/lib/supabase",
    "@/lib/supabase-repository",
    "@supabase/supabase-js",
    "signInWithPassword",
    "signUpWithPassword"
  ]),
  sourceHas("lib/storage.ts", [
    "BACKUP_SCHEMA_VERSION = 1",
    "WorkspaceBackup",
    "createWorkspaceBackup",
    "serializeWorkspaceBackup",
    "parseWorkspaceBackup",
    "localStorage",
    "youtubeChannel"
  ]),
  sourceHas("lib/types.ts", [
    '"Idea"',
    '"Research"',
    '"Script"',
    '"Voiceover"',
    '"Editing"',
    '"Thumbnail"',
    '"Uploaded"',
    '"Published"',
    "YouTubeSyncedVideo",
    "YouTubeConnectionStatus",
    "YouTubeSyncResponse",
    '"Club Stories"',
    '"Player Stories"',
    '"Football Business"',
    '"Tactics"',
    '"Historical Moments"',
    '"Transfers"',
    '"Controversies"'
  ]),
  arrayLengthAtLeast("lib/types.ts", "PRODUCTION_STATUSES", 8),
  arrayLengthAtLeast("lib/types.ts", "IDEA_CATEGORIES", 7),
  arrayLengthAtLeast("lib/generators.ts", "titleAngles", 20),
  sourceHas("lib/generators.ts", [
    "generateScriptDraft",
    "generateTitleOptions",
    "generateThumbnailConcepts",
    "targetDurationMinutes",
    "clampVideoDuration",
    "researchNotes",
    "researchSources",
    "buildResearchBeat",
    "hook",
    "introduction",
    "conclusion"
  ]),
  sourceHas("lib/workspace.ts", [
    "createLocalVideoIdea",
    "filterIdeas",
    "elevateStatus",
    "getNextStatus",
    "createProductionEvent",
    "applyProductionTransition",
    "parseSourceLines",
    "sanitizeMetrics",
    "emptyNewIdea",
    "uploadedAt"
  ]),
  sourceHas("lib/supabase-repository.ts", [
    "fetchWorkspace",
    "seedStarterWorkspace",
    "createRemoteIdea",
    "updateRemoteIdea",
    "saveRemoteProductionEvent",
    "published_url",
    "published_at",
    "research_notes",
    "research_sources",
    "saveRemoteScriptDraft",
    "saveRemoteAnalyticsSnapshot",
    "replaceRemoteTitleOptions",
    "replaceRemoteThumbnailConcepts"
  ]),
  sourceHas("lib/supabase.ts", [
    "NEXT_PUBLIC_ENABLE_SUPABASE_SYNC",
    "isSupabaseSyncEnabled",
    "isSupabaseConfigured",
    "loadOptionalSupabaseSdk"
  ]),
  sourceHas("supabase/schema.sql", [
    "create table if not exists public.video_ideas",
    "create table if not exists public.script_drafts",
    "create table if not exists public.title_options",
    "create table if not exists public.thumbnail_concepts",
    "create table if not exists public.production_events",
    "from_status text",
    "to_status text not null",
    "create table if not exists public.analytics_snapshots",
    "Uploaded",
    "youtube_video_id text",
    "likes integer not null default 0",
    "impressions integer not null default 0",
    "source text not null default 'manual'",
    "research_notes text not null default ''",
    "research_sources text[] not null default '{}'",
    "search_vector tsvector",
    "enable row level security",
    "create policy video_ideas_owner_policy",
    "create or replace function public.handle_new_user"
  ]),
  sourceHas("vercel.json", ["nextjs", "npm run build"]),
  sourceHas("types/next.d.ts", [
    '/// <reference types="next" />',
    '/// <reference types="next/image-types/global" />'
  ]),
  sourceHas("README.md", [
    "Local-only by default",
    "optional dependency",
    "Next.js also installs platform-specific optional packages",
    "Backup Data",
    "Restore Data",
    "JSON backup",
    "npm run verify:local",
    "npm run verify:backup",
    "npm run verify:cloud-readiness",
    "npm run verify:domain",
    "npm run verify:offline",
    "npm run verify:prod",
    "npm run qa:screenshots",
    "npm run qa:workflow",
    "npm run verify:release",
    "optionalDependencies",
    "loads it dynamically",
    "Optional Future Supabase Sync",
    "clears the generated `.next` directory",
    "types/next.d.ts",
    "docs/youtube-setup.md",
    "Sync YouTube Analytics",
    "Manual analytics fallback",
    "GitHub Portfolio Handoff",
    "docs/github-portfolio.md",
    "beyond-the-scoreline-backup-*.json"
  ]),
  sourceHas("docs/github-portfolio.md", [
    "GitHub Portfolio Handoff",
    "npm run verify:release",
    "Keep Private Data Out Of Git",
    ".gitattributes",
    "beyond-the-scoreline-backup-*.json",
    "git init",
    "git add .",
    "git commit -m",
    "git remote add origin",
    "git push -u origin main",
    "optional future Supabase sync"
  ]),
  sourceHas("docs/youtube-setup.md", [
    "YouTube Data API v3",
    "YouTube Analytics API",
    "OAuth client ID",
    "GOOGLE_CLIENT_ID",
    "GOOGLE_CLIENT_SECRET",
    "GOOGLE_OAUTH_REDIRECT_URI",
    "Sync YouTube Analytics",
    ".local/youtube-token.enc.json"
  ]),
  sourceHas(".env.example", [
    "NEXT_PUBLIC_ENABLE_SUPABASE_SYNC=0",
    "NEXT_PUBLIC_SUPABASE_URL=",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY=",
    "SUPABASE_TEST_EMAIL=",
    "SUPABASE_TEST_PASSWORD=",
    "GOOGLE_CLIENT_ID=",
    "GOOGLE_CLIENT_SECRET=",
    "GOOGLE_OAUTH_REDIRECT_URI=",
    "YOUTUBE_ANALYTICS_START_DATE=",
    "YOUTUBE_TOKEN_ENCRYPTION_KEY="
  ]),
  sourceHas("lib/duration.ts", [
    "MIN_VIDEO_DURATION_MINUTES = 8",
    "MAX_VIDEO_DURATION_MINUTES = 12",
    "DEFAULT_VIDEO_DURATION_MINUTES = 10",
    "clampVideoDuration"
  ]),
  sourceHas("lib/analytics.ts", [
    "uploadedLast30Days",
    "uploadsPerWeek",
    "latestUploadAt",
    "bestPerformingVideo",
    "viewsOverTime",
    "manualMetricCount",
    "syncedMetricCount"
  ]),
  sourceHas("scripts/verify-supabase-live.mjs", [
    "signInWithPassword",
    "video_ideas",
    "script_drafts",
    "title_options",
    "thumbnail_concepts",
    "production_events",
    "analytics_snapshots"
  ]),
  sourceHas("scripts/verify-production-smoke.mjs", [
    "next",
    "Production System",
    "Video Idea Database",
    "Football content desk",
    "Local workspace",
    "Backup Data",
    "Restore Data"
  ]),
  sourceHas("scripts/capture-ui-screenshots.mjs", [
    "desktop",
    "mobile",
    "--window-size",
    "--screenshot",
    "getHeadlessBrowserFlags"
  ]),
  sourceHas("scripts/clean-next-cache.mjs", [
    ".next",
    "assertInsideWorkspace",
    "Cleaned .next build directory",
    "Close any running Next.js server"
  ]),
  sourceHas("scripts/verify-browser-workflow.mjs", [
    "Workflow QA",
    "backup-data-button",
    "Restore Data",
    "Local data ready",
    "allowDownloads",
    "Backup file created",
    "Restore verified",
    "verifyRestoreWorkflow",
    "restore-data-button",
    "restore-data-input",
    "Title selection verified",
    "Thumbnail save toggle verified",
    "Idea filters verified",
    "Tracker move verified",
    "trackerMoveVerified",
    "Analytics metrics verified",
    "analytics-average-duration-stat",
    "Manual",
    "idea-search-input",
    "category-filter-select",
    "status-filter-select",
    "data-selected",
    "thumbnail-save-button",
    "tracker-move-button",
    "getTrackerCardByTitle",
    "Moved from Idea to Research",
    "getHeadlessBrowserFlags",
    "generate-script-button",
    "generate-titles-button",
    "generate-thumbnails-button",
    "analytics-save-button",
    "publishing-save-button",
    "Production Tracker",
    "Analytics Dashboard"
  ]),
  sourceHas("scripts/verify-backup-format.mjs", [
    "serializeWorkspaceBackup",
    "parseWorkspaceBackup",
    "Backup format verification passed",
    "missing required video idea data",
    "backup version is not supported"
  ]),
  sourceHas("scripts/verify-domain-behavior.mjs", [
    "generateScriptDraft",
    "generateTitleOptions",
    "generateThumbnailConcepts",
    "getAnalyticsSummary",
    "getStatusCounts",
    "getCategoryPerformance",
    "createLocalVideoIdea",
    "filterIdeas",
    "applyProductionTransition",
    "sanitizeMetrics",
    "Domain behavior verification passed",
    "title generator returns 20 options",
    "script duration is clamped"
  ]),
  sourceHas("scripts/verify-offline-runtime.mjs", [
    "Offline runtime verification passed",
    "collectRuntimeFiles",
    "runtime graph excludes Supabase client",
    "runtime graph excludes local YouTube OAuth token storage",
    "runtime graph excludes server YouTube API client",
    "saved workspace loads from localStorage",
    "reset removes saved local workspace",
    "next/font"
  ]),
  sourceHas("scripts/verify-cloud-readiness.mjs", [
    "Cloud readiness verification passed",
    "Supabase remains optional for normal local usage.",
    "NEXT_PUBLIC_ENABLE_SUPABASE_SYNC",
    "requiredTables",
    "create table if not exists public.${table}",
    "create policy ${table}_owner_policy",
    "scripts/verify-supabase-live.mjs",
    "components/workspace-app.tsx"
  ]),
  sourceHas("scripts/verify-local-suite.mjs", [
    "MVP contract",
    "Backup format",
    "Domain behavior",
    "Offline runtime",
    "Optional cloud readiness",
    "TypeScript",
    "Production HTTP smoke",
    "Browser workflow QA",
    "Desktop/mobile screenshots"
  ]),
  sourceHas("scripts/verify-release.mjs", [
    "Local MVP verification",
    "VERIFY_CLOUD",
    "Optional live Supabase verification",
    "Release verification passed"
  ]),
  sourceHas("docs/verification.md", [
    "Requirement Evidence Map",
    "npm run verify:local",
    "npm run verify:cloud-readiness",
    "optionalDependencies",
    "dynamic loader",
    "Backup Data",
    "Restore Data",
    ".next` build-cache cleanup",
    "Stable tracked Next type declarations",
    "GitHub portfolio handoff",
    "backup-file ignore rule",
    "Scalable architecture",
    "lib/workspace.ts",
    "npm run verify:supabase",
    "optional future cloud contract",
    "Real YouTube analytics path",
    "Manual fallback labels",
    "optional future cloud-sync proof"
  ]),
  sourceHas("docs/completion-audit.md", [
    "MVP Completion Audit",
    "Local-first personal MVP",
    "Workspace domain rules",
    "Backup and restore",
    "GitHub portfolio handoff",
    "GitHub portfolio readiness",
    "clears generated `.next` output",
    "types/next.d.ts",
    "Optional cloud readiness",
    "YouTube analytics sync",
    "SDK is not a regular app dependency",
    "npm run verify:release"
  ])
];

const failures = checks.filter((check) => !check.ok);

if (failures.length > 0) {
  console.error("MVP verification failed:");
  for (const failure of failures) {
    console.error(`- ${failure.label}`);
  }
  process.exit(1);
}

console.log(`MVP verification passed (${checks.length} checks).`);

function fileExists(relativePath) {
  return {
    label: `${relativePath} exists`,
    ok: fs.existsSync(path.join(root, relativePath))
  };
}

function packageHas(packageName, section = "dependencies") {
  const packageJson = JSON.parse(
    fs.readFileSync(path.join(root, "package.json"), "utf8")
  );

  return {
    label: `package.json has ${section}.${packageName}`,
    ok: Boolean(packageJson[section]?.[packageName])
  };
}

function packageScriptHas(scriptName, needle) {
  const packageJson = JSON.parse(
    fs.readFileSync(path.join(root, "package.json"), "utf8")
  );
  const script = packageJson.scripts?.[scriptName] ?? "";

  return {
    label: `package.json script ${scriptName} includes ${needle}`,
    ok: script.includes(needle)
  };
}

function sourceHas(relativePath, needles) {
  const absolutePath = path.join(root, relativePath);
  const source = fs.existsSync(absolutePath)
    ? fs.readFileSync(absolutePath, "utf8")
    : "";
  const missing = needles.filter((needle) => !source.includes(needle));

  return {
    label: `${relativePath} contains ${missing.join(", ")}`,
    ok: missing.length === 0
  };
}

function sourceOmits(relativePath, needles) {
  const absolutePath = path.join(root, relativePath);
  const source = fs.existsSync(absolutePath)
    ? fs.readFileSync(absolutePath, "utf8")
    : "";
  const present = needles.filter((needle) => source.includes(needle));

  return {
    label: `${relativePath} omits ${present.join(", ")}`,
    ok: present.length === 0
  };
}

function arrayLengthAtLeast(relativePath, arrayName, minimumLength) {
  const absolutePath = path.join(root, relativePath);
  const source = fs.existsSync(absolutePath)
    ? fs.readFileSync(absolutePath, "utf8")
    : "";
  const match = source.match(
    new RegExp(`(?:const|export const)\\s+${arrayName}\\s*=\\s*\\[([\\s\\S]*?)\\]`)
  );
  const items = match?.[1]?.match(/"[^"]+"|'[^']+'/g) ?? [];

  return {
    label: `${relativePath} has at least ${minimumLength} ${arrayName} items`,
    ok: items.length >= minimumLength
  };
}
