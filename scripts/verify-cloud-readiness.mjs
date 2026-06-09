import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

const requiredTables = {
  profiles: [
    "id uuid primary key references auth.users(id) on delete cascade",
    "channel_name text not null default 'Beyond The Scoreline'",
    "timezone text not null default 'Europe/Stockholm'",
    "created_at timestamptz not null default now()",
    "updated_at timestamptz not null default now()"
  ],
  video_ideas: [
    "user_id uuid not null references auth.users(id) on delete cascade",
    "title text not null",
    "category text not null",
    "status text not null default 'Idea'",
    "premise text not null default ''",
    "angle text not null default ''",
    "research_notes text not null default ''",
    "research_sources text[] not null default '{}'",
    "priority text not null default 'Medium'",
    "target_duration_minutes numeric(4,1) not null default 10.0",
    "published_url text",
    "published_at timestamptz",
    "uploaded_at timestamptz",
    "youtube_video_id text",
    "youtube_title text",
    "search_vector tsvector"
  ],
  script_drafts: [
    "user_id uuid not null references auth.users(id) on delete cascade",
    "idea_id bigint not null references public.video_ideas(id) on delete cascade",
    "version integer not null default 1",
    "target_duration_minutes numeric(4,1) not null default 10.0",
    "hook text not null",
    "introduction text not null",
    "body jsonb not null default '[]'::jsonb",
    "conclusion text not null"
  ],
  title_options: [
    "user_id uuid not null references auth.users(id) on delete cascade",
    "idea_id bigint not null references public.video_ideas(id) on delete cascade",
    "title text not null",
    "rationale text not null default ''",
    "score integer not null default 70 check (score between 0 and 100)",
    "selected boolean not null default false"
  ],
  thumbnail_concepts: [
    "user_id uuid not null references auth.users(id) on delete cascade",
    "idea_id bigint not null references public.video_ideas(id) on delete cascade",
    "concept text not null",
    "visual_direction text not null",
    "emotional_angle text not null",
    "text_options text[] not null default '{}'",
    "saved boolean not null default true"
  ],
  production_events: [
    "user_id uuid not null references auth.users(id) on delete cascade",
    "idea_id bigint not null references public.video_ideas(id) on delete cascade",
    "from_status text",
    "to_status text not null",
    "note text not null default ''"
  ],
  analytics_snapshots: [
    "user_id uuid not null references auth.users(id) on delete cascade",
    "idea_id bigint not null references public.video_ideas(id) on delete cascade",
    "views integer not null default 0 check (views >= 0)",
    "likes integer not null default 0 check (likes >= 0)",
    "comments integer not null default 0 check (comments >= 0)",
    "watch_time_hours numeric(10,2) not null default 0 check (watch_time_hours >= 0)",
    "ctr numeric(5,2) not null default 0 check (ctr >= 0)",
    "average_view_duration_seconds integer not null default 0 check (average_view_duration_seconds >= 0)",
    "impressions integer not null default 0 check (impressions >= 0)",
    "subscribers_gained integer not null default 0 check (subscribers_gained >= 0)",
    "source text not null default 'manual' check (source in ('manual', 'youtube'))",
    "recorded_at timestamptz not null default now()"
  ]
};

const repositoryFunctions = [
  "getCurrentUser",
  "signInWithPassword",
  "signUpWithPassword",
  "signOut",
  "fetchWorkspace",
  "seedStarterWorkspace",
  "createRemoteIdea",
  "updateRemoteIdea",
  "saveRemoteScriptDraft",
  "replaceRemoteTitleOptions",
  "updateRemoteTitleSelection",
  "replaceRemoteThumbnailConcepts",
  "updateRemoteThumbnailSaved",
  "saveRemoteProductionEvent",
  "saveRemoteAnalyticsSnapshot"
];

const futureTables = Object.keys(requiredTables);
const workspaceTables = futureTables.filter((table) => table !== "profiles");

const checks = [
  fileExists("lib/supabase.ts"),
  fileExists("lib/supabase-repository.ts"),
  fileExists("supabase/schema.sql"),
  fileExists("scripts/verify-supabase-live.mjs"),
  packageHasScript("verify:cloud-readiness", "node scripts/verify-cloud-readiness.mjs"),
  packageHasScript("verify:supabase", "node scripts/verify-supabase-live.mjs"),
  packageHasOptionalDependency("@supabase/supabase-js"),
  sourceHas("lib/supabase.ts", [
    "NEXT_PUBLIC_ENABLE_SUPABASE_SYNC",
    "supabaseFeatureFlag === \"1\"",
    "isSupabaseSyncEnabled",
    "isSupabaseConfigured",
    "supabasePackageName = \"@supabase/supabase-js\"",
    "loadOptionalSupabaseSdk",
    "return null",
    "createClient(supabaseUrl, supabaseAnonKey)"
  ]),
  sourceHas("lib/supabase-repository.ts", repositoryFunctions),
  ...workspaceTables.map((table) =>
    sourceHas("lib/supabase-repository.ts", [`.from("${table}")`])
  ),
  sourceOmits("components/workspace-app.tsx", [
    "@/lib/supabase",
    "@/lib/supabase-repository",
    "@supabase/supabase-js",
    "signInWithPassword",
    "signUpWithPassword",
    "fetchWorkspace("
  ]),
  sourceHas(".env.example", [
    "NEXT_PUBLIC_ENABLE_SUPABASE_SYNC=0",
    "NEXT_PUBLIC_SUPABASE_URL=",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY=",
    "SUPABASE_TEST_EMAIL=",
    "SUPABASE_TEST_PASSWORD="
  ]),
  sourceHas("README.md", [
    "Local-only by default",
    "optional dependency",
    "Next.js also installs platform-specific optional packages",
    "npm run verify:cloud-readiness",
    "Optional Future Supabase Sync",
    "optionalDependencies",
    "loads it dynamically",
    "NEXT_PUBLIC_ENABLE_SUPABASE_SYNC=1",
    "npm run verify:supabase",
    "VERIFY_CLOUD=1 npm run verify:release"
  ]),
  sourceHas("docs/supabase-setup.md", [
    "Supabase is not required for normal local use",
    "optional dependency",
    "Next.js also installs platform-specific optional packages",
    "npm run verify:cloud-readiness",
    "NEXT_PUBLIC_ENABLE_SUPABASE_SYNC=1",
    "npm run verify:supabase"
  ]),
  sourceHas("docs/verification.md", [
    "npm run verify:cloud-readiness",
    "optionalDependencies",
    "dynamic loader",
    "optional future cloud contract",
    "npm run verify:supabase",
    "VERIFY_CLOUD=1 npm run verify:release"
  ]),
  sourceHas("vercel.json", [
    "\"framework\": \"nextjs\"",
    "\"buildCommand\": \"npm run build\"",
    "\"devCommand\": \"npm run dev\"",
    "\"installCommand\": \"npm install\""
  ]),
  sourceHas("supabase/schema.sql", [
    "create extension if not exists pgcrypto",
    "create or replace function public.set_updated_at()",
    "create or replace function public.handle_new_user()",
    "create trigger on_auth_user_created",
    "create index if not exists video_ideas_search_idx on public.video_ideas using gin (search_vector)"
  ]),
  ...futureTables.flatMap((table) => [
    sourceHas("supabase/schema.sql", [`create table if not exists public.${table}`]),
    sourceHas("supabase/schema.sql", requiredTables[table]),
    sourceHas("supabase/schema.sql", [
      `alter table public.${table} enable row level security`
    ]),
    sourceHas("supabase/schema.sql", [`create policy ${table}_owner_policy`])
  ]),
  sourceHas("scripts/verify-supabase-live.mjs", [
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "SUPABASE_TEST_EMAIL",
    "SUPABASE_TEST_PASSWORD",
    "signInWithPassword",
    "Live Supabase verification requires real environment values.",
    "delete()",
    "await supabase.auth.signOut()"
  ]),
  ...workspaceTables.map((table) =>
    sourceHas("scripts/verify-supabase-live.mjs", [table])
  )
];

const failures = checks.filter((check) => !check.ok);

if (failures.length > 0) {
  console.error("Cloud readiness verification failed:");
  for (const failure of failures) {
    console.error(`- ${failure.label}`);
  }
  process.exit(1);
}

console.log(`Cloud readiness verification passed (${checks.length} checks).`);
console.log("Supabase remains optional for normal local usage.");

function fileExists(relativePath) {
  return {
    label: `${relativePath} exists`,
    ok: fs.existsSync(path.join(root, relativePath))
  };
}

function packageHasScript(scriptName, expectedCommand) {
  const packageJson = readPackageJson();

  return {
    label: `package.json has scripts.${scriptName}`,
    ok: packageJson.scripts?.[scriptName] === expectedCommand
  };
}

function packageHasOptionalDependency(packageName) {
  const packageJson = readPackageJson();

  return {
    label: `package.json has optionalDependencies.${packageName}`,
    ok: Boolean(packageJson.optionalDependencies?.[packageName])
  };
}

function sourceHas(relativePath, needles) {
  const source = readSource(relativePath);
  const missing = needles.filter((needle) => !source.includes(needle));

  return {
    label: `${relativePath} contains ${missing.join(", ")}`,
    ok: missing.length === 0
  };
}

function sourceOmits(relativePath, needles) {
  const source = readSource(relativePath);
  const present = needles.filter((needle) => source.includes(needle));

  return {
    label: `${relativePath} omits ${present.join(", ")}`,
    ok: present.length === 0
  };
}

function readPackageJson() {
  return JSON.parse(readSource("package.json"));
}

function readSource(relativePath) {
  const absolutePath = path.join(root, relativePath);
  if (!fs.existsSync(absolutePath)) {
    return "";
  }

  return fs.readFileSync(absolutePath, "utf8");
}
