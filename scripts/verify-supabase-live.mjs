import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const root = process.cwd();

loadEnvFile(".env");
loadEnvFile(".env.local");

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const testEmail = process.env.SUPABASE_TEST_EMAIL;
const testPassword = process.env.SUPABASE_TEST_PASSWORD;

const missing = [
  ["NEXT_PUBLIC_SUPABASE_URL", supabaseUrl],
  ["NEXT_PUBLIC_SUPABASE_ANON_KEY", supabaseAnonKey],
  ["SUPABASE_TEST_EMAIL", testEmail],
  ["SUPABASE_TEST_PASSWORD", testPassword]
]
  .filter(([, value]) => !value)
  .map(([name]) => name);

if (missing.length > 0) {
  console.error("Live Supabase verification requires real environment values.");
  console.error(`Missing: ${missing.join(", ")}`);
  console.error(
    "Create a confirmed Supabase Auth test user, add these values to .env.local, then rerun npm run verify:supabase."
  );
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false
  }
});

const marker = `BTS live verification ${new Date().toISOString()}`;
let ideaId;

try {
  const signIn = await supabase.auth.signInWithPassword({
    email: testEmail,
    password: testPassword
  });
  assertSupabaseResult(signIn.error, "sign in");

  const userId = signIn.data.user?.id;
  if (!userId) {
    throw new Error("Supabase sign-in did not return a user id.");
  }

  const idea = await insertOne("video_ideas", {
    user_id: userId,
    title: marker,
    category: "Club Stories",
    status: "Idea",
    premise: "Live verification topic for the production workflow.",
    angle: "Prove Supabase RLS and persistence for Beyond The Scoreline.",
    research_notes: "Confirm idea, script, titles, thumbnail, tracker, and analytics writes.",
    research_sources: ["https://example.com/beyond-the-scoreline-live-qa"],
    priority: "Medium",
    target_duration_minutes: 10
  });
  ideaId = idea.id;

  await insertOne("script_drafts", {
    user_id: userId,
    idea_id: ideaId,
    target_duration_minutes: 10,
    hook: "The scoreline never told the full story.",
    introduction: "This live verification draft proves the script table is writable.",
    body: [
      "Open with the historical stakes.",
      "Explain the business decision.",
      "Close with the football consequence."
    ],
    conclusion: "The workflow is ready for production use."
  });

  await insertOne("title_options", {
    user_id: userId,
    idea_id: ideaId,
    title: "The Football Story Nobody Saw Coming",
    rationale: "Curiosity-led without inventing facts.",
    score: 86,
    selected: true
  });

  await insertOne("thumbnail_concepts", {
    user_id: userId,
    idea_id: ideaId,
    concept: "A split-frame rise and collapse composition.",
    visual_direction: "Hero subject on the left, consequence on the right, clean pitch texture.",
    emotional_angle: "Curiosity and consequence.",
    text_options: ["WHAT HAPPENED?", "THE FALL", "BEYOND"],
    saved: true
  });

  await insertOne("production_events", {
    user_id: userId,
    idea_id: ideaId,
    from_status: "Idea",
    to_status: "Research",
    note: "Live Supabase verification event"
  });

  await insertOne("analytics_snapshots", {
    user_id: userId,
    idea_id: ideaId,
    views: 1200,
    likes: 120,
    comments: 14,
    watch_time_hours: 85.5,
    ctr: 6.4,
    average_view_duration_seconds: 312,
    impressions: 18750,
    subscribers_gained: 8,
    source: "manual"
  });

  const update = await supabase
    .from("video_ideas")
    .update({
      status: "Published",
      published_url: "https://youtube.com/watch?v=live-verification",
      published_at: new Date().toISOString()
    })
    .eq("user_id", userId)
    .eq("id", ideaId)
    .select("id,status,published_url,published_at")
    .single();
  assertSupabaseResult(update.error, "update published details");

  const checks = await Promise.all([
    selectCount("script_drafts", userId, ideaId),
    selectCount("title_options", userId, ideaId),
    selectCount("thumbnail_concepts", userId, ideaId),
    selectCount("production_events", userId, ideaId),
    selectCount("analytics_snapshots", userId, ideaId)
  ]);

  if (checks.some((count) => count < 1)) {
    throw new Error(`Expected related rows were not readable: ${checks.join(", ")}`);
  }

  console.log("Live Supabase verification passed.");
  console.log(`Verified user: ${testEmail}`);
  console.log(`Created and cleaned up idea id: ${ideaId}`);
} finally {
  if (ideaId) {
    const cleanup = await supabase
      .from("video_ideas")
      .delete()
      .eq("id", ideaId);

    if (cleanup.error) {
      console.error(`Cleanup failed for idea ${ideaId}: ${cleanup.error.message}`);
    }
  }

  await supabase.auth.signOut();
}

async function insertOne(table, row) {
  const result = await supabase.from(table).insert(row).select("*").single();
  assertSupabaseResult(result.error, `insert into ${table}`);
  return result.data;
}

async function selectCount(table, userId, currentIdeaId) {
  const result = await supabase
    .from(table)
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("idea_id", currentIdeaId);
  assertSupabaseResult(result.error, `select from ${table}`);
  return result.count ?? 0;
}

function assertSupabaseResult(error, label) {
  if (error) {
    throw new Error(`Supabase ${label} failed: ${error.message}`);
  }
}

function loadEnvFile(relativePath) {
  const absolutePath = path.join(root, relativePath);

  if (!fs.existsSync(absolutePath)) {
    return;
  }

  for (const line of fs.readFileSync(absolutePath, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();

    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }

    const separatorIndex = trimmed.indexOf("=");
    if (separatorIndex === -1) {
      continue;
    }

    const key = trimmed.slice(0, separatorIndex).trim();
    const value = trimmed.slice(separatorIndex + 1).trim();

    if (!process.env[key]) {
      process.env[key] = stripOptionalQuotes(value);
    }
  }
}

function stripOptionalQuotes(value) {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }

  return value;
}
