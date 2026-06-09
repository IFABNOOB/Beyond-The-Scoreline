import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import ts from "typescript";

const root = process.cwd();
const runtimeEntries = ["app/page.tsx", "app/layout.tsx"];
const activeRuntimeFiles = collectRuntimeFiles(runtimeEntries);

verifyRuntimeBoundaries();
verifyStorageBehavior();

console.log("Offline runtime verification passed.");

function verifyRuntimeBoundaries() {
  const forbiddenNeedles = [
    "@/lib/supabase",
    "@/lib/supabase-repository",
    "@supabase/supabase-js",
    "next/font",
    "process.env.NEXT_PUBLIC_SUPABASE"
  ];
  const failures = [];

  for (const relativePath of activeRuntimeFiles) {
    const source = readText(relativePath);
    for (const needle of forbiddenNeedles) {
      if (source.includes(needle)) {
        failures.push(`${relativePath} contains ${needle}`);
      }
    }
  }

  if (failures.length > 0) {
    throw new Error(`Normal app runtime is not offline/local-only:\n${failures.join("\n")}`);
  }

  assert(
    activeRuntimeFiles.includes("components/workspace-app.tsx"),
    "runtime graph includes dashboard component"
  );
  assert(activeRuntimeFiles.includes("lib/storage.ts"), "runtime graph includes local storage");
  assert(!activeRuntimeFiles.includes("lib/supabase.ts"), "runtime graph excludes Supabase client");
  assert(
    !activeRuntimeFiles.includes("lib/supabase-repository.ts"),
    "runtime graph excludes Supabase repository"
  );
  assert(
    !activeRuntimeFiles.includes("lib/youtube-oauth.ts"),
    "runtime graph excludes local YouTube OAuth token storage"
  );
  assert(
    !activeRuntimeFiles.includes("lib/youtube-api.ts"),
    "runtime graph excludes server YouTube API client"
  );
}

function verifyStorageBehavior() {
  const sampleSeedIdea = createIdea("seed-idea", "Seed Idea");
  const restoredIdea = createIdea("restored-idea", "Restored Local Idea");
  const localStorageMap = new Map();
  const storageModule = loadStorageModule({
    seedIdeas: [sampleSeedIdea],
    window: {
      localStorage: {
        getItem(key) {
          return localStorageMap.has(key) ? localStorageMap.get(key) : null;
        },
        setItem(key, value) {
          localStorageMap.set(key, String(value));
        },
        removeItem(key) {
          localStorageMap.delete(key);
        }
      }
    }
  });

  assert(
    storageModule.loadWorkspaceState().ideas[0].id === "seed-idea",
    "empty localStorage loads seed ideas"
  );

  storageModule.saveWorkspaceState({
    ideas: [restoredIdea],
    youtubeChannel: {
      subscriberCount: 25,
      totalViews: 1000,
      videoCount: 3,
      dailyViews: [{ date: "2026-06-06", views: 100 }]
    }
  });
  assert(
    storageModule.loadWorkspaceState().ideas[0].id === "restored-idea",
    "saved workspace loads from localStorage"
  );
  assert(
    storageModule.loadWorkspaceState().youtubeChannel.totalViews === 1000,
    "saved YouTube channel snapshot loads from localStorage"
  );

  localStorageMap.set("bts-workspace-v1", "not json");
  assert(
    storageModule.loadWorkspaceState().ideas[0].id === "seed-idea",
    "invalid localStorage falls back to seed ideas"
  );

  localStorageMap.set("bts-workspace-v1", JSON.stringify({ notIdeas: [] }));
  assert(
    storageModule.loadWorkspaceState().ideas[0].id === "seed-idea",
    "missing idea array falls back to seed ideas"
  );

  storageModule.saveWorkspaceState({ ideas: [restoredIdea] });
  storageModule.resetWorkspaceState();
  assert(
    storageModule.loadWorkspaceState().ideas[0].id === "seed-idea",
    "reset removes saved local workspace"
  );
}

function collectRuntimeFiles(entries) {
  const visited = new Set();
  const pending = [...entries];

  while (pending.length > 0) {
    const current = normalizePath(pending.pop());
    if (visited.has(current) || !isSourceFile(current)) {
      continue;
    }

    visited.add(current);
    const source = readText(current);
    for (const specifier of getImportSpecifiers(source)) {
      const resolved = resolveImport(current, specifier);
      if (resolved) {
        pending.push(resolved);
      }
    }
  }

  return Array.from(visited).sort();
}

function getImportSpecifiers(source) {
  const specifiers = [];
  const importPattern = /import\s+(?:type\s+)?(?:[\s\S]*?\s+from\s+)?["']([^"']+)["']/g;
  let match;

  while ((match = importPattern.exec(source))) {
    specifiers.push(match[1]);
  }

  return specifiers;
}

function resolveImport(fromPath, specifier) {
  if (specifier.startsWith("@/")) {
    return resolveSourcePath(specifier.slice(2));
  }

  if (specifier.startsWith(".")) {
    return resolveSourcePath(path.join(path.dirname(fromPath), specifier));
  }

  return null;
}

function resolveSourcePath(basePath) {
  const candidates = [
    basePath,
    `${basePath}.tsx`,
    `${basePath}.ts`,
    path.join(basePath, "index.tsx"),
    path.join(basePath, "index.ts")
  ].map(normalizePath);

  return candidates.find((candidate) =>
    fs.existsSync(path.join(root, candidate))
  );
}

function loadStorageModule({ seedIdeas, window }) {
  const storagePath = path.join(root, "lib", "storage.ts");
  const source = fs.readFileSync(storagePath, "utf8");
  const transpiled = ts.transpileModule(source, {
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
    window,
    require(specifier) {
      if (specifier === "@/lib/seed-data") {
        return { seedIdeas };
      }

      throw new Error(`Unexpected import in offline verifier: ${specifier}`);
    }
  };

  vm.runInNewContext(transpiled, sandbox, {
    filename: storagePath
  });

  return storageModule.exports;
}

function createIdea(id, title) {
  return {
    id,
    title,
    category: "Club Stories",
    status: "Idea",
    premise: "Premise",
    angle: "Angle",
    researchNotes: "",
    researchSources: [],
    priority: "Medium",
    targetDurationMinutes: 10,
    createdAt: "2026-06-06T00:00:00.000Z",
    updatedAt: "2026-06-06T00:00:00.000Z",
    metrics: {
      views: 0,
      likes: 0,
      comments: 0,
      watchTimeHours: 0,
      ctr: 0,
      averageViewDurationSeconds: 0,
      impressions: 0,
      subscribersGained: 0,
      source: "manual"
    },
    titleOptions: [],
    thumbnailConcepts: []
  };
}

function readText(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

function isSourceFile(relativePath) {
  return relativePath.endsWith(".ts") || relativePath.endsWith(".tsx");
}

function normalizePath(value) {
  return value.replace(/\\/g, "/");
}

function assert(condition, label) {
  if (!condition) {
    throw new Error(`Failed offline runtime assertion: ${label}`);
  }
}
