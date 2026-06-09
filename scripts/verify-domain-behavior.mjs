import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";

const root = process.cwd();
const loadedModules = new Map();

const types = loadTsModule("lib/types.ts");
const duration = loadTsModule("lib/duration.ts");
const generators = loadTsModule("lib/generators.ts");
const analytics = loadTsModule("lib/analytics.ts");
const workspace = loadTsModule("lib/workspace.ts");

verifyDuration();
verifyGenerators();
verifyAnalytics();
verifyWorkspaceRules();

console.log("Domain behavior verification passed.");

function verifyDuration() {
  assert(duration.clampVideoDuration(4) === 8, "duration clamps low values to 8");
  assert(duration.clampVideoDuration(10) === 10, "duration keeps values inside range");
  assert(duration.clampVideoDuration(18) === 12, "duration clamps high values to 12");
}

function verifyGenerators() {
  const script = generators.generateScriptDraft(
    "How Leicester City Shocked England",
    "Club Stories",
    "Focus on recruitment, belief, and what the table alone cannot explain.",
    13,
    "Use wage bill context and preseason odds to ground the story.",
    ["https://example.com/wage-bill", "https://example.com/odds"]
  );

  assert(script.targetDurationMinutes === 12, "script duration is clamped to 12 minutes");
  assert(script.hook.includes("How Leicester City Shocked England"), "script hook names topic");
  assert(script.introduction.includes("beyond the scoreline"), "script introduction uses channel framing");
  assert(Array.isArray(script.body) && script.body.length >= 5, "script body includes category beats plus research");
  assert(script.body.every((beat) => /^\d+:\d{2} - /.test(beat)), "script body beats include timestamps");
  assert(
    script.body.some((beat) => beat.includes("wage bill context") && beat.includes("example.com/odds")),
    "script body includes research notes and sources"
  );
  assert(script.conclusion.length > 80, "script conclusion is substantive");

  const shortScript = generators.generateScriptDraft(
    "Why Pressing Changed Football",
    "Tactics",
    "Explain it simply.",
    6
  );
  assert(shortScript.targetDurationMinutes === 8, "script duration is clamped to 8 minutes");

  const titles = generators.generateTitleOptions("The Transfer That Changed Barcelona");
  assert(titles.length === 20, "title generator returns 20 options");
  assert(titles.every((option) => option.title.length > 10), "title options are readable");
  assert(titles.every((option) => option.rationale.length > 20), "title options include rationale");
  assert(titles.every((option) => option.score > 0), "title options include CTR score");
  assert(titles.every((option) => option.selected === false), "title options start unselected");

  const thumbnails = generators.generateThumbnailConcepts(
    "The Rise and Fall of Valencia",
    "Club Stories"
  );
  assert(thumbnails.length >= 3, "thumbnail planner returns concepts");
  assert(thumbnails.every((concept) => concept.textOptions.length >= 3), "thumbnail concepts include text ideas");
  assert(thumbnails.every((concept) => concept.visualDirection.length > 40), "thumbnail concepts include visual direction");
  assert(thumbnails.every((concept) => concept.emotionalAngle.length > 0), "thumbnail concepts include emotional angle");
}

function verifyAnalytics() {
  const today = new Date().toISOString().slice(0, 10);
  const oldDate = "2020-01-01";
  const ideas = [
    createIdea({
      id: "published-1",
      category: "Club Stories",
      status: "Published",
      publishedAt: today,
      metrics: { views: 1000, watchTimeHours: 50, ctr: 7, averageViewDurationSeconds: 300 }
    }),
    createIdea({
      id: "published-2",
      category: "Transfers",
      status: "Published",
      publishedAt: oldDate,
      metrics: { views: 3000, watchTimeHours: 150, ctr: 9, averageViewDurationSeconds: 420 }
    }),
    createIdea({
      id: "draft-1",
      category: "Tactics",
      status: "Script",
      metrics: { views: 9999, watchTimeHours: 999, ctr: 99, averageViewDurationSeconds: 999 }
    })
  ];

  const summary = analytics.getAnalyticsSummary(ideas);
  assert(summary.publishedCount === 2, "analytics counts published videos only");
  assert(summary.totalViews === 4000, "analytics sums published views");
  assert(summary.totalWatchTime === 200, "analytics sums published watch time");
  assert(summary.averageCtr === 8, "analytics averages published CTR");
  assert(summary.averageViewDurationSeconds === 360, "analytics averages view duration");
  assert(summary.bestPerformingVideo.id === "published-2", "analytics finds best video by views");
  assert(summary.latestPublishedVideo.id === "published-1", "analytics finds latest video");
  assert(summary.uploadedLast30Days >= 1, "analytics counts recent uploads");
  assert(summary.uploadsPerWeek > 0, "analytics calculates upload frequency");
  assert(summary.latestUploadAt === today, "analytics finds latest upload");

  const syncedSummary = analytics.getAnalyticsSummary(ideas, {
    subscriberCount: 123,
    totalViews: 9000,
    videoCount: 2,
    lastSyncedAt: "2026-06-06T00:00:00.000Z",
    dailyViews: [{ date: today, views: 222 }]
  });
  assert(syncedSummary.totalSubscribers === 123, "analytics uses synced subscribers");
  assert(syncedSummary.totalViews === 9000, "analytics uses synced channel views");
  assert(syncedSummary.viewsOverTime[0].views === 222, "analytics uses synced daily views");

  const statusCounts = analytics.getStatusCounts(ideas);
  assert(statusCounts.length === types.PRODUCTION_STATUSES.length, "status counts cover every production stage");
  assert(
    statusCounts.find((item) => item.status === "Published")?.count === 2,
    "status counts published ideas"
  );
  assert(
    statusCounts.find((item) => item.status === "Script")?.count === 1,
    "status counts script-stage ideas"
  );
  assert(
    statusCounts.some((item) => item.status === "Uploaded"),
    "status counts include uploaded stage"
  );

  const categoryPerformance = analytics.getCategoryPerformance(ideas);
  assert(categoryPerformance[0].category === "Transfers", "category performance sorts by published views");
  assert(
    categoryPerformance.some((item) => item.category === "Club Stories" && item.views === 1000),
    "category performance keeps category totals"
  );
  assert(
    !categoryPerformance.some((item) => item.category === "Tactics"),
    "category performance excludes draft metrics"
  );
}

function verifyWorkspaceRules() {
  const created = workspace.createLocalVideoIdea(
    {
      title: "  The Club That Rebuilt From Nothing  ",
      category: "Club Stories",
      premise: "  Premise with space  ",
      angle: "  Follow the boardroom and fan story  ",
      researchNotes: "  Debt, recruitment, academy pathway  ",
      researchSources: ["https://example.com/rebuild"],
      priority: "High"
    },
    {
      id: "idea-created",
      timestamp: "2026-06-06T12:00:00.000Z"
    }
  );

  assert(created.title === "The Club That Rebuilt From Nothing", "workspace trims new idea title");
  assert(created.premise === "Premise with space", "workspace trims new idea premise");
  assert(created.targetDurationMinutes === 10, "workspace uses default video duration");
  assert(created.metrics.views === 0, "workspace creates empty analytics metrics");
  assert(created.titleOptions.length === 0, "workspace creates empty title options");
  assert(
    workspace.createLocalVideoIdea(
      { ...workspace.emptyNewIdea, title: "   " },
      { id: "empty", timestamp: "2026-06-06T12:00:00.000Z" }
    ) === null,
    "workspace rejects blank ideas"
  );

  const ideas = [
    created,
    createIdea({
      id: "research-match",
      category: "Tactics",
      status: "Research",
      publishedAt: undefined,
      metrics: { views: 10, watchTimeHours: 1, ctr: 2, averageViewDurationSeconds: 30 },
      researchNotes: "Counter-pressing source pack",
      researchSources: ["https://example.com/pressing"]
    })
  ];
  assert(
    workspace.filterIdeas({
      ideas,
      searchTerm: "pressing",
      categoryFilter: "Tactics",
      statusFilter: "Research"
    }).length === 1,
    "workspace filters by search, category, and status"
  );

  assert(workspace.elevateStatus("Idea", "Script") === "Script", "workspace status can advance");
  assert(workspace.elevateStatus("Published", "Script") === "Published", "workspace status does not regress");
  assert(workspace.getNextStatus("Thumbnail") === "Uploaded", "workspace advances thumbnail to uploaded");
  assert(workspace.getNextStatus("Published") === "Published", "workspace next status caps at published");

  const previousIdea = createIdea({
    id: "transition",
    category: "Club Stories",
    status: "Script",
    publishedAt: undefined,
    metrics: { views: 0, watchTimeHours: 0, ctr: 0, averageViewDurationSeconds: 0 }
  });
  const transitioned = workspace.applyProductionTransition(
    previousIdea,
    { ...previousIdea, status: "Published", updatedAt: "2026-06-06T12:00:00.000Z" },
    "Publishing details saved",
    { eventId: "event-1", timestamp: "2026-06-06T12:00:00.000Z" }
  );
  assert(transitioned.statusEvent.id === "event-1", "workspace creates transition event");
  assert(
    transitioned.nextIdea.publishedAt === "2026-06-06T12:00:00.000Z",
    "workspace sets publish date when moving to published"
  );
  assert(
    transitioned.nextIdea.productionEvents[0].note === "Publishing details saved",
    "workspace stores production transition note"
  );

  const uploaded = workspace.applyProductionTransition(
    previousIdea,
    { ...previousIdea, status: "Uploaded", updatedAt: "2026-06-06T12:00:00.000Z" },
    "Upload saved",
    { eventId: "event-upload", timestamp: "2026-06-06T12:30:00.000Z" }
  );
  assert(
    uploaded.nextIdea.uploadedAt === "2026-06-06T12:30:00.000Z",
    "workspace sets upload date when moving to uploaded"
  );
  assert(
    workspace.applyProductionTransition(previousIdea, previousIdea).statusEvent === null,
    "workspace skips event when status is unchanged"
  );

  assert(
    workspace.parseSourceLines(" https://a.example \n\nhttps://a.example\nReport title ").length === 2,
    "workspace parses and deduplicates source lines"
  );

  const metrics = workspace.sanitizeMetrics({
    views: 1200.7,
    watchTimeHours: 3.456,
    ctr: -9,
    averageViewDurationSeconds: Number.NaN
  });
  assert(metrics.views === 1201, "workspace rounds view counts");
  assert(metrics.watchTimeHours === 3.46, "workspace rounds watch time");
  assert(metrics.ctr === 0, "workspace clamps negative CTR");
  assert(metrics.averageViewDurationSeconds === 0, "workspace normalizes invalid average duration");
  assert(metrics.likes === 0, "workspace fills missing likes");
  assert(metrics.source === "manual", "workspace labels sanitized metrics as manual");
}

function createIdea(overrides) {
  const metrics = {
    views: 0,
    likes: 0,
    comments: 0,
    watchTimeHours: 0,
    ctr: 0,
    averageViewDurationSeconds: 0,
    impressions: 0,
    subscribersGained: 0,
    source: "manual",
    ...(overrides.metrics ?? {})
  };

  return {
    id: overrides.id,
    title: overrides.id,
    category: overrides.category,
    status: overrides.status,
    premise: "Premise",
    angle: "Angle",
    researchNotes: overrides.researchNotes ?? "",
    researchSources: overrides.researchSources ?? [],
    priority: "Medium",
    targetDurationMinutes: 10,
    createdAt: "2026-06-06T00:00:00.000Z",
    updatedAt: "2026-06-06T00:00:00.000Z",
    publishedAt: overrides.publishedAt,
    metrics,
    titleOptions: [],
    thumbnailConcepts: []
  };
}

function loadTsModule(relativePath) {
  const normalizedPath = relativePath.replace(/\\/g, "/");
  if (loadedModules.has(normalizedPath)) {
    return loadedModules.get(normalizedPath).exports;
  }

  const absolutePath = path.join(root, normalizedPath);
  const source = fs.readFileSync(absolutePath, "utf8");
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      esModuleInterop: true,
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020
    }
  }).outputText;
  const localModule = { exports: {} };
  loadedModules.set(normalizedPath, localModule);

  const sandbox = {
    module: localModule,
    exports: localModule.exports,
    require(specifier) {
      if (specifier.startsWith("@/")) {
        return loadTsModule(`${specifier.slice(2)}.ts`);
      }

      throw new Error(`Unexpected import in domain verifier: ${specifier}`);
    }
  };

  vm.runInNewContext(transpiled, sandbox, {
    filename: absolutePath
  });

  return localModule.exports;
}

function assert(condition, label) {
  if (!condition) {
    throw new Error(`Failed domain assertion: ${label}`);
  }
}
