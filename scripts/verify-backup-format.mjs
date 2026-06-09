import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";

const root = process.cwd();
const storagePath = path.join(root, "lib", "storage.ts");
const storageSource = fs.readFileSync(storagePath, "utf8");
const transpiled = ts.transpileModule(storageSource, {
  compilerOptions: {
    esModuleInterop: true,
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2020
  }
}).outputText;

const storageModule = { exports: {} };
const sandbox = {
  module: storageModule,
  exports: storageModule.exports,
  require(specifier) {
    if (specifier === "@/lib/seed-data") {
      return { seedIdeas: [] };
    }

    throw new Error(`Unexpected import in backup verifier: ${specifier}`);
  }
};

vm.runInNewContext(transpiled, sandbox, {
  filename: storagePath
});

const {
  parseWorkspaceBackup,
  serializeWorkspaceBackup
} = storageModule.exports;

if (
  typeof parseWorkspaceBackup !== "function" ||
  typeof serializeWorkspaceBackup !== "function"
) {
  throw new Error("Backup helpers were not exported from lib/storage.ts.");
}

const sampleIdea = {
  id: "idea-backup-test",
  title: "Backup Test: The Night Football Changed",
  category: "Historical Moments",
  status: "Published",
  premise: "A test idea for backup verification.",
  angle: "Show that local creator data survives export and restore.",
  researchNotes: "Research note survives backup.",
  researchSources: ["https://example.com/source"],
  priority: "High",
  targetDurationMinutes: 10,
  createdAt: "2026-06-06T00:00:00.000Z",
  updatedAt: "2026-06-06T00:00:00.000Z",
  publishedAt: "2026-06-06",
  publishedUrl: "https://youtube.com/watch?v=backup-test",
  uploadedAt: "2026-06-05T12:00:00.000Z",
  youtubeVideoId: "backup-test",
  youtubeTitle: "Backup Test Synced Title",
  metrics: {
    views: 12345,
    likes: 1200,
    comments: 98,
    watchTimeHours: 250.5,
    ctr: 8.1,
    averageViewDurationSeconds: 420,
    impressions: 152407,
    subscribersGained: 33,
    source: "youtube",
    updatedAt: "2026-06-07T00:00:00.000Z"
  },
  scriptDraft: {
    hook: "Hook",
    introduction: "Introduction",
    body: ["Body beat"],
    conclusion: "Conclusion",
    targetDurationMinutes: 10,
    createdAt: "2026-06-06T00:00:00.000Z"
  },
  titleOptions: [
    {
      id: "title-1",
      title: "The Night Football Changed",
      rationale: "Clear stakes.",
      score: 91,
      selected: true
    }
  ],
  thumbnailConcepts: [
    {
      id: "thumbnail-1",
      concept: "Split-screen stadium image",
      visualDirection: "High contrast",
      emotionalAngle: "Shock",
      textOptions: ["FOOTBALL CHANGED"],
      saved: true
    }
  ],
  productionEvents: [
    {
      id: "event-1",
      fromStatus: "Thumbnail",
      toStatus: "Published",
      note: "Publishing details saved",
      createdAt: "2026-06-06T00:00:00.000Z"
    }
  ]
};

const sampleChannel = {
  channelId: "channel-backup-test",
  title: "Beyond The Scoreline",
  subscriberCount: 1000,
  totalViews: 50000,
  videoCount: 12,
  lastSyncedAt: "2026-06-07T00:00:00.000Z",
  dailyViews: [{ date: "2026-06-06", views: 1234 }]
};

const serialized = serializeWorkspaceBackup({
  ideas: [sampleIdea],
  youtubeChannel: sampleChannel
});
const parsed = JSON.parse(serialized);
const restored = parseWorkspaceBackup(serialized);
const legacySerialized = serializeWorkspaceBackup([sampleIdea]);
const legacyRestored = parseWorkspaceBackup(legacySerialized);

assert(parsed.appName === "Beyond The Scoreline", "backup app name");
assert(parsed.schemaVersion === 1, "backup schema version");
assert(typeof parsed.exportedAt === "string", "backup export timestamp");
assert(parsed.youtubeChannel.channelId === "channel-backup-test", "backup channel snapshot");
assert(restored.ideas.length === 1, "restored idea count");
assert(restored.ideas[0].scriptDraft.hook === "Hook", "restored script draft");
assert(restored.ideas[0].titleOptions[0].selected, "restored title selection");
assert(restored.ideas[0].thumbnailConcepts[0].saved, "restored thumbnail save");
assert(restored.ideas[0].productionEvents[0].toStatus === "Published", "restored production event");
assert(restored.ideas[0].metrics.views === 12345, "restored analytics");
assert(restored.ideas[0].metrics.source === "youtube", "restored analytics source");
assert(restored.ideas[0].youtubeVideoId === "backup-test", "restored YouTube match");
assert(restored.youtubeChannel.totalViews === 50000, "restored channel analytics");
assert(legacyRestored.ideas[0].id === sampleIdea.id, "legacy idea-array backups still restore");

expectRejected("{not json}", "valid Beyond The Scoreline JSON backup");
expectRejected(
  JSON.stringify({ appName: "Other App", schemaVersion: 1, ideas: [sampleIdea] }),
  "not a Beyond The Scoreline backup"
);
expectRejected(
  JSON.stringify({ appName: "Beyond The Scoreline", schemaVersion: 99, ideas: [sampleIdea] }),
  "backup version is not supported"
);
expectRejected(
  JSON.stringify({ appName: "Beyond The Scoreline", schemaVersion: 1, ideas: [{}] }),
  "missing required video idea data"
);

console.log("Backup format verification passed.");

function assert(condition, label) {
  if (!condition) {
    throw new Error(`Failed backup assertion: ${label}`);
  }
}

function expectRejected(rawBackup, messagePart) {
  try {
    parseWorkspaceBackup(rawBackup);
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "message" in error &&
      typeof error.message === "string" &&
      error.message.includes(messagePart)
    ) {
      return;
    }

    throw error;
  }

  throw new Error(`Expected backup parse to reject: ${messagePart}`);
}
