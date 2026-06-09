import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const appPort = Number(process.env.WORKFLOW_PORT ?? 3052);
const cdpPort = Number(process.env.CDP_PORT ?? 9333);
const appUrl = `http://127.0.0.1:${appPort}`;
const origin = new URL(appUrl).origin;
const outputBaseDir = path.join(root, ".qa-workflow");
const outputDir = path.join(
  outputBaseDir,
  `run-${process.pid}-${Date.now()}`
);
const profileDir = path.join(outputDir, "chrome-profile");
const downloadDir = path.join(outputDir, "downloads");

assertInsideWorkspace(outputBaseDir);
assertInsideWorkspace(outputDir);
fs.mkdirSync(profileDir, { recursive: true });
fs.mkdirSync(downloadDir, { recursive: true });

if (process.env.SKIP_BUILD !== "1") {
  const npmCommand = getNpmCommand();
  await runCommand(npmCommand.command, [...npmCommand.args, "run", "build"]);
}

const server = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    String(appPort)
  ],
  {
    cwd: root,
    stdio: ["ignore", "pipe", "pipe"]
  }
);

let serverLog = "";
server.stdout.on("data", (chunk) => {
  serverLog += chunk.toString();
});
server.stderr.on("data", (chunk) => {
  serverLog += chunk.toString();
});

let browser;
let cdp;

try {
  await waitForHttp(appUrl, 30000, () => server.exitCode, () => serverLog);

  const browserPath = findBrowserPath();
  browser = spawn(
    browserPath,
    [
      ...getHeadlessBrowserFlags(),
      "--no-first-run",
      "--no-default-browser-check",
      `--remote-debugging-port=${cdpPort}`,
      `--user-data-dir=${profileDir}`,
      "--window-size=1440,1000",
      appUrl
    ],
    {
      cwd: root,
      stdio: ["ignore", "pipe", "pipe"]
    }
  );

  let browserLog = "";
  browser.stdout.on("data", (chunk) => {
    browserLog += chunk.toString();
  });
  browser.stderr.on("data", (chunk) => {
    browserLog += chunk.toString();
  });

  const pageWebSocketUrl = await waitForPageWebSocket(cdpPort, 30000, () => {
    if (browser?.exitCode !== null) {
      return `Chrome exited early.\n${browserLog}`;
    }

    return "";
  });

  cdp = await createCdpClient(pageWebSocketUrl);
  await cdp.send("Runtime.enable");
  await cdp.send("Page.enable");
  await allowDownloads(cdp, downloadDir);
  await cdp.send("Storage.clearDataForOrigin", {
    origin,
    storageTypes: "all"
  });
  await cdp.send("Page.reload");

  const workflowResult = await evaluate(cdp, buildWorkflowScript());
  const downloadedBackup = await waitForDownloadedBackup(
    downloadDir,
    12000,
    workflowResult.title
  );
  const restoreResult = await verifyRestoreWorkflow(
    cdp,
    workflowResult.title,
    fs.readFileSync(downloadedBackup, "utf8")
  );
  await cdp.send("Page.reload");
  const persisted = await evaluate(
    cdp,
    `
      (async () => {
        const title = ${JSON.stringify(workflowResult.title)};
        const startedAt = Date.now();

        while (Date.now() - startedAt < 12000) {
          if (document.body.innerText.includes(title)) {
            return true;
          }

          await new Promise((resolve) => setTimeout(resolve, 100));
        }

        return false;
      })()
    `
  );

  if (!persisted) {
    throw new Error("Workflow idea did not persist after reload.");
  }

  if (!restoreResult.restoreVerified) {
    throw new Error("Restore Data did not restore the workflow idea.");
  }

  if (!workflowResult.ideaFiltersVerified) {
    throw new Error("Idea database filters did not narrow to the workflow idea.");
  }

  if (!workflowResult.analyticsMetricsVerified) {
    throw new Error("Analytics dashboard metrics did not reflect the workflow data.");
  }

  if (!workflowResult.trackerMoveVerified) {
    throw new Error("Production tracker Move control did not advance the workflow idea.");
  }

  console.log("Browser workflow verification passed.");
  console.log(`Created idea: ${workflowResult.title}`);
  console.log(`Generated titles: ${workflowResult.titleOptions}`);
  console.log(`Title selection verified: ${workflowResult.titleSelectionVerified}`);
  console.log(`Generated thumbnail concepts: ${workflowResult.thumbnailConcepts}`);
  console.log(`Thumbnail save toggle verified: ${workflowResult.thumbnailSaveVerified}`);
  console.log(`Idea filters verified: ${workflowResult.ideaFiltersVerified}`);
  console.log(`Tracker move verified: ${workflowResult.trackerMoveVerified}`);
  console.log(`Analytics metrics verified: ${workflowResult.analyticsMetricsVerified}`);
  console.log(`Restore verified: ${restoreResult.restoreVerified}`);
  console.log(`Published video metric visible: ${workflowResult.publishedMetricVisible}`);
  console.log(`Backup file created: ${formatBackupFileName(downloadedBackup)}`);
} finally {
  cdp?.close();
  await stopProcess(browser);
  await stopProcess(server);
  await removeDirectory(outputDir, { throwOnFailure: false });
}

process.exit(0);

async function allowDownloads(cdpClient, directoryPath) {
  try {
    await cdpClient.send("Browser.setDownloadBehavior", {
      behavior: "allow",
      downloadPath: directoryPath
    });
    return;
  } catch {
    await cdpClient.send("Page.setDownloadBehavior", {
      behavior: "allow",
      downloadPath: directoryPath
    });
  }
}

async function waitForDownloadedBackup(directoryPath, timeoutMs, expectedTitle) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const files = fs.existsSync(directoryPath)
      ? fs
          .readdirSync(directoryPath)
          .filter(
            (file) =>
              file.startsWith("beyond-the-scoreline-backup-") &&
              (file.endsWith(".json") || file.endsWith(".json.crdownload"))
          )
      : [];

    for (const file of files) {
      const filePath = path.join(directoryPath, file);
      const stats = fs.statSync(filePath);
      if (stats.size > 100) {
        const parsed = JSON.parse(fs.readFileSync(filePath, "utf8"));
        if (
          Array.isArray(parsed.ideas) &&
          parsed.ideas.length > 0 &&
          (!expectedTitle ||
            parsed.ideas.some((idea) => idea?.title === expectedTitle))
        ) {
          return filePath;
        }
      }
    }

    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  throw new Error("Timed out waiting for Backup Data JSON download.");
}

function formatBackupFileName(filePath) {
  return path.basename(filePath).replace(/\.crdownload$/, "");
}

function buildWorkflowScript() {
  return String.raw`
    (async () => {
      const title = "Workflow QA: How Pressing Changed Modern Football " + Date.now().toString(36);
      const premise =
        "A tactical story about how coordinated pressing changed football business and squad building.";
      const angle =
        "Show how the scoreline hides the training, recruitment, and risk behind the pressing revolution.";
      let generatedTitleCount = 0;
      let generatedThumbnailCount = 0;
      let titleSelectionVerified = false;
      let thumbnailSaveVerified = false;
      let ideaFiltersVerified = false;
      let analyticsMetricsVerified = false;
      let trackerMoveVerified = false;

      await waitFor(() => document.body.innerText.includes("Production System"), "workspace shell");
      await waitFor(() => document.querySelector('[data-testid="new-idea-form"]'), "new idea form");
      await waitFor(
        () =>
          document.body.innerText.includes("Backup Data") &&
          document.body.innerText.includes("Restore Data"),
        "local backup controls"
      );
      await waitFor(
        () => document.body.innerText.includes("Local data ready"),
        "local workspace hydration"
      );

      setValue(document.querySelector('[placeholder="Why Inter Miami changed MLS"]'), title);
      setValue(
        document.querySelector('[placeholder="The central story in one or two sentences"]'),
        premise
      );
      setValue(
        document.querySelector('[placeholder="The specific editorial point of view"]'),
        angle
      );
      setValue(getByTestId("new-idea-category-select"), "Tactics");
      await waitFor(
        () => document.querySelector('[placeholder="Why Inter Miami changed MLS"]').value === title,
        "new idea form values"
      );
      getByTestId("new-idea-form").requestSubmit();
      await waitFor(
        () =>
          document.body.innerText.includes(title) &&
          document.querySelectorAll('[data-testid="idea-row"]').length >= 11,
        "new idea row"
      );

      clickByTestId("nav-tracker");
      await waitFor(() => document.body.innerText.includes("Production Tracker"), "tracker view");
      await waitFor(
        () => getTrackerCardByTitle(title)?.getAttribute("data-status") === "Idea",
        "workflow idea starts in tracker Idea stage"
      );
      const trackerIdeaCard = getTrackerCardByTitle(title);
      trackerIdeaCard.querySelector('[data-testid="tracker-move-button"]')?.click();
      await waitFor(
        () =>
          getTrackerCardByTitle(title)?.getAttribute("data-status") === "Research" &&
          getByTestId("selected-idea-panel").innerText.includes("Moved from Idea to Research"),
        "tracker move advances workflow idea to Research"
      );
      trackerMoveVerified =
        getTrackerCardByTitle(title)?.getAttribute("data-status") === "Research";

      clickByTestId("nav-scripts");
      await waitFor(() => document.body.innerText.includes("Script Generator"), "script view");
      clickByTestId("generate-script-button");
      await waitFor(
        () =>
          ["Hook", "Introduction", "Body", "Conclusion"].every((part) =>
            document.body.innerText.includes(part)
          ),
        "generated script draft"
      );

      clickByTestId("nav-titles");
      await waitFor(() => document.body.innerText.includes("Title Generator"), "title view");
      clickByTestId("generate-titles-button");
      await waitFor(
        () => document.querySelectorAll('[data-testid="title-option"]').length === 20,
        "20 generated titles"
      );
      generatedTitleCount = document.querySelectorAll('[data-testid="title-option"]').length;
      const firstTitle = document.querySelector('[data-testid="title-option"]');
      firstTitle?.click();
      await waitFor(
        () => firstTitle?.getAttribute("data-selected") === "true",
        "selected title option"
      );
      titleSelectionVerified = firstTitle?.getAttribute("data-selected") === "true";

      clickByTestId("nav-thumbnails");
      await waitFor(
        () => document.body.innerText.includes("Thumbnail Planner"),
        "thumbnail view"
      );
      clickByTestId("generate-thumbnails-button");
      await waitFor(
        () => document.querySelectorAll('[data-testid="thumbnail-concept"]').length >= 3,
        "thumbnail concepts"
      );
      generatedThumbnailCount =
        document.querySelectorAll('[data-testid="thumbnail-concept"]').length;
      const firstThumbnail = document.querySelector('[data-testid="thumbnail-concept"]');
      const firstThumbnailButton = firstThumbnail?.querySelector(
        '[data-testid="thumbnail-save-button"]'
      );
      if (!firstThumbnail || !firstThumbnailButton) {
        throw new Error("Missing thumbnail concept save control.");
      }
      await waitFor(
        () => firstThumbnail.getAttribute("data-saved") === "true",
        "initial saved thumbnail concept"
      );
      firstThumbnailButton.click();
      await waitFor(
        () => firstThumbnail.getAttribute("data-saved") === "false",
        "unsaved thumbnail concept"
      );
      firstThumbnailButton.click();
      await waitFor(
        () => firstThumbnail.getAttribute("data-saved") === "true",
        "resaved thumbnail concept"
      );
      thumbnailSaveVerified = firstThumbnail.getAttribute("data-saved") === "true";

      setValue(getByTestId("metric-views-input"), "12345");
      setValue(getByTestId("metric-watch-hours-input"), "250.5");
      setValue(getByTestId("metric-ctr-input"), "8.1");
      setValue(getByTestId("metric-average-view-duration-input"), "420");
      await new Promise((resolve) => setTimeout(resolve, 150));
      clickByTestId("analytics-save-button");
      await waitFor(
        () => getSavedIdea(title)?.metrics?.views === 12345,
        "manual analytics saved"
      );

      setValue(
        getByTestId("published-url-input"),
        "https://youtube.com/watch?v=workflow-qa"
      );
      setValue(getByTestId("published-date-input"), "2026-06-06");
      clickByTestId("publishing-save-button");
      await waitFor(
        () =>
          getByTestId("selected-idea-panel").innerText.includes("Published") &&
          document.body.innerText.includes("Publishing details saved"),
        "published state and history"
      );

      clickByTestId("nav-tracker");
      await waitFor(
        () =>
          document.body.innerText.includes("Production Tracker") &&
          document.body.innerText.includes(title) &&
          document.body.innerText.includes("Published"),
        "production tracker"
      );

      clickByTestId("nav-analytics");
      await waitFor(
        () =>
          document.body.innerText.includes("Analytics Dashboard") &&
          document.body.innerText.includes("Manual") &&
          document.body.innerText.includes("Published Videos") &&
          document.body.innerText.includes(title) &&
          document.body.innerText.includes("12.3K"),
        "analytics dashboard update"
      );
      await waitFor(
        () => {
          const averageDurationText = getByTestId(
            "analytics-average-duration-stat"
          ).innerText;
          const views = getStatNumber("analytics-views-stat");
          const ctr = getStatNumber("analytics-ctr-stat");
          const hasManual = document.body.innerText.includes("Manual");
          window.__workflowDebug = {
            averageDurationText,
            ctr,
            hasManual,
            views
          };

          return (
            views >= 12300 &&
            averageDurationText.includes("7:00") &&
            ctr > 0 &&
            hasManual
          );
        },
        "analytics metric totals"
      );
      analyticsMetricsVerified =
        getStatNumber("analytics-views-stat") >= 12300 &&
        getByTestId("analytics-average-duration-stat").innerText.includes("7:00") &&
        getStatNumber("analytics-ctr-stat") > 0 &&
        document.body.innerText.includes("Manual");

      clickByTestId("nav-ideas");
      await waitFor(() => document.body.innerText.includes("Video Idea Database"), "ideas view");
      setValue(getByTestId("idea-search-input"), title);
      await waitFor(
        () =>
          getVisibleIdeaRows().length === 1 &&
          getVisibleIdeaRows()[0].innerText.includes(title),
        "search filters to workflow idea"
      );
      setValue(getByTestId("category-filter-select"), "Tactics");
      await waitFor(
        () =>
          getVisibleIdeaRows().length === 1 &&
          getVisibleIdeaRows()[0].getAttribute("data-category") === "Tactics",
        "category filter keeps workflow idea"
      );
      setValue(getByTestId("status-filter-select"), "Published");
      await waitFor(
        () =>
          getVisibleIdeaRows().length === 1 &&
          getVisibleIdeaRows()[0].getAttribute("data-status") === "Published",
        "status filter keeps published workflow idea"
      );
      ideaFiltersVerified =
        getVisibleIdeaRows().length === 1 &&
        getVisibleIdeaRows()[0].innerText.includes(title) &&
        getVisibleIdeaRows()[0].getAttribute("data-category") === "Tactics" &&
        getVisibleIdeaRows()[0].getAttribute("data-status") === "Published";
      setValue(getByTestId("idea-search-input"), "");
      setValue(getByTestId("category-filter-select"), "All");
      setValue(getByTestId("status-filter-select"), "All");

      clickByTestId("backup-data-button");
      await waitFor(
        () => document.body.innerText.includes("Backup created"),
        "backup confirmation"
      );
      await new Promise((resolve) => setTimeout(resolve, 1000));

      return {
        title,
        titleOptions: generatedTitleCount,
        titleSelectionVerified,
        thumbnailConcepts: generatedThumbnailCount,
        thumbnailSaveVerified,
        ideaFiltersVerified,
        analyticsMetricsVerified,
        trackerMoveVerified,
        publishedMetricVisible: document.body.innerText.includes("12.3K")
      };
    })()

    function getByTestId(testId) {
      const element = document.querySelector('[data-testid="' + testId + '"]');

      if (!element) {
        throw new Error("Missing element: " + testId);
      }

      return element;
    }

    function clickByTestId(testId) {
      getByTestId(testId).scrollIntoView({ block: "center", inline: "center" });
      getByTestId(testId).click();
    }

    function getVisibleIdeaRows() {
      return Array.from(document.querySelectorAll('[data-testid="idea-row"]'));
    }

    function getTrackerCardByTitle(title) {
      return Array.from(document.querySelectorAll('[data-testid="tracker-card"]')).find((card) =>
        card.innerText.includes(title)
      );
    }

    function getStatNumber(testId) {
      const text = getByTestId(testId).innerText;
      const match = text.match(/([0-9]+(?:\.[0-9]+)?)([KMB])?/i);

      if (!match) {
        return 0;
      }

      const value = Number(match[1]);
      const suffix = (match[2] ?? "").toUpperCase();

      if (suffix === "B") {
        return value * 1000000000;
      }

      if (suffix === "M") {
        return value * 1000000;
      }

      if (suffix === "K") {
        return value * 1000;
      }

      return value;
    }

    function getSavedIdea(title) {
      try {
        const workspace = JSON.parse(localStorage.getItem("bts-workspace-v1") ?? "{}");
        return workspace.ideas?.find((idea) => idea.title === title);
      } catch {
        return null;
      }
    }

    function setValue(element, value) {
      if (!element) {
        throw new Error("Cannot set missing input to " + value);
      }

      const prototype =
        element instanceof HTMLTextAreaElement
          ? HTMLTextAreaElement.prototype
          : element instanceof HTMLSelectElement
            ? HTMLSelectElement.prototype
            : HTMLInputElement.prototype;
      const descriptor = Object.getOwnPropertyDescriptor(prototype, "value");
      const previousValue = element.value;
      descriptor?.set?.call(element, value);
      element._valueTracker?.setValue(previousValue);
      element.dispatchEvent(new Event("input", { bubbles: true }));
      element.dispatchEvent(new Event("change", { bubbles: true }));
    }

    async function waitFor(predicate, label, timeoutMs = 12000) {
      const startedAt = Date.now();

      while (Date.now() - startedAt < timeoutMs) {
        if (predicate()) {
          return;
        }

        await new Promise((resolve) => setTimeout(resolve, 100));
      }

      const debug = window.__workflowDebug
        ? " " + JSON.stringify(window.__workflowDebug)
        : "";
      throw new Error("Timed out waiting for " + label + debug);
    }
  `;
}

async function verifyRestoreWorkflow(cdpClient, title, rawBackup) {
  await evaluate(
    cdpClient,
    `
      localStorage.setItem("bts-workspace-v1", JSON.stringify({ ideas: [] }));
      true;
    `
  );
  await cdpClient.send("Page.reload");
  await waitForBrowserPredicate(
    cdpClient,
    `
      (() => {
        let ideaCount = null;

        try {
          ideaCount = JSON.parse(localStorage.getItem("bts-workspace-v1") ?? "{}").ideas?.length;
        } catch {
          ideaCount = null;
        }

        return document.readyState === "complete" &&
          document.body.innerText.includes("Local data ready") &&
          ideaCount === 0 &&
          !document.body.innerText.includes(${JSON.stringify(title)});
      })()
    `,
    "local workspace cleared before restore",
    15000
  );

  return evaluate(cdpClient, buildRestoreWorkflowScript(title, rawBackup));
}

function buildRestoreWorkflowScript(title, rawBackup) {
  return `
    (async () => {
      const title = ${JSON.stringify(title)};
      const rawBackup = ${JSON.stringify(rawBackup)};

      await waitFor(() => document.body.innerText.includes("Production System"), "workspace shell");
      await waitFor(() => !document.body.innerText.includes(title), "workflow idea cleared from local workspace");
      await waitFor(() => document.querySelector('[data-testid="restore-data-button"]'), "restore button");
      const input = getByTestId("restore-data-input");
      const file = new File([rawBackup], "beyond-the-scoreline-workflow-restore.json", {
        type: "application/json"
      });
      const transfer = new DataTransfer();
      transfer.items.add(file);
      input.files = transfer.files;
      input.dispatchEvent(new Event("change", { bubbles: true }));

      await waitFor(
        () =>
          document.body.innerText.includes("Restored") &&
          document.body.innerText.includes(title),
        "restored backup data"
      );

      return {
        restoreVerified: document.body.innerText.includes(title)
      };
    })()

    function getByTestId(testId) {
      const element = document.querySelector('[data-testid="' + testId + '"]');

      if (!element) {
        throw new Error("Missing element: " + testId);
      }

      return element;
    }

    async function waitFor(predicate, label, timeoutMs = 12000) {
      const startedAt = Date.now();

      while (Date.now() - startedAt < timeoutMs) {
        if (predicate()) {
          return;
        }

        await new Promise((resolve) => setTimeout(resolve, 100));
      }

      throw new Error("Timed out waiting for " + label);
    }
  `;
}

function getNpmCommand() {
  if (process.env.npm_execpath) {
    return {
      command: process.execPath,
      args: [process.env.npm_execpath]
    };
  }

  return {
    command: process.platform === "win32" ? "npm.cmd" : "npm",
    args: []
  };
}

function findBrowserPath() {
  const windowsCandidates = [
    path.join(process.env.ProgramFiles ?? "", "Microsoft", "Edge", "Application", "msedge.exe"),
    path.join(
      process.env["ProgramFiles(x86)"] ?? "",
      "Microsoft",
      "Edge",
      "Application",
      "msedge.exe"
    ),
    path.join(process.env.ProgramFiles ?? "", "Google", "Chrome", "Application", "chrome.exe"),
    path.join(
      process.env["ProgramFiles(x86)"] ?? "",
      "Google",
      "Chrome",
      "Application",
      "chrome.exe"
    )
  ];
  const unixCandidates = [
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser"
  ];
  const candidates = [
    process.env.BROWSER_PATH,
    ...(process.platform === "win32" ? windowsCandidates : unixCandidates)
  ].filter(Boolean);

  const browserPath = candidates.find((candidate) => fs.existsSync(candidate));

  if (!browserPath) {
    throw new Error(
      "No Chrome or Edge executable found. Set BROWSER_PATH to a headless-capable browser."
    );
  }

  return browserPath;
}

function getHeadlessBrowserFlags() {
  return [
    "--headless=new",
    "--disable-gpu",
    "--disable-gpu-sandbox",
    "--disable-dev-shm-usage",
    "--disable-accelerated-2d-canvas",
    "--disable-accelerated-video-decode",
    "--disable-gpu-compositing",
    "--disable-features=VizDisplayCompositor",
    "--no-sandbox",
    "--use-angle=swiftshader"
  ];
}

function createCdpClient(webSocketUrl) {
  const socket = new WebSocket(webSocketUrl);
  let nextId = 1;
  const pending = new Map();

  socket.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    const request = pending.get(message.id);

    if (!request) {
      return;
    }

    pending.delete(message.id);
    if (message.error) {
      request.reject(
        new Error(`${request.method} failed: ${JSON.stringify(message.error)}`)
      );
    } else {
      request.resolve(message);
    }
  });

  return new Promise((resolve, reject) => {
    socket.addEventListener("open", () => {
      resolve({
        close: () => socket.close(),
        send(method, params = {}) {
          const id = nextId++;
          const payload = { id, method, params };

          return new Promise((requestResolve, requestReject) => {
            pending.set(id, {
              method,
              reject: requestReject,
              resolve: requestResolve
            });
            socket.send(JSON.stringify(payload));
          });
        }
      });
    });
    socket.addEventListener("error", reject);
  });
}

async function evaluate(cdpClient, expression) {
  const response = await cdpClient.send("Runtime.evaluate", {
    awaitPromise: true,
    expression,
    returnByValue: true,
    userGesture: true
  });

  if (response.result.exceptionDetails) {
    throw new Error(formatException(response.result.exceptionDetails));
  }

  const result = response.result.result;
  if (result.subtype === "error") {
    throw new Error(result.description ?? "Browser evaluation failed.");
  }

  return result.value;
}

async function waitForBrowserPredicate(cdpClient, expression, label, timeoutMs = 12000) {
  const deadline = Date.now() + timeoutMs;
  let lastError = "";

  while (Date.now() < deadline) {
    try {
      if (await evaluate(cdpClient, expression)) {
        return;
      }
    } catch (error) {
      lastError = error.message;
    }

    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  const suffix = lastError ? ` Last browser error: ${lastError}` : "";
  throw new Error(`Timed out waiting for ${label}.${suffix}`);
}

function formatException(exceptionDetails) {
  const message =
    exceptionDetails.exception?.description ??
    exceptionDetails.text ??
    "Browser evaluation failed.";

  return message;
}

async function waitForPageWebSocket(port, timeoutMs, getFailureMessage) {
  const listUrl = `http://127.0.0.1:${port}/json/list`;
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    const failureMessage = getFailureMessage();
    if (failureMessage) {
      throw new Error(failureMessage);
    }

    try {
      const response = await fetch(listUrl);
      const targets = await response.json();
      const page = targets.find((target) => target.type === "page");

      if (page?.webSocketDebuggerUrl) {
        return page.webSocketDebuggerUrl;
      }
    } catch {
      // Keep polling until Chrome exposes the debugging endpoint.
    }

    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  throw new Error(`Timed out waiting for Chrome DevTools at ${listUrl}.`);
}

function runCommand(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: root,
      stdio: "inherit"
    });

    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`${command} ${args.join(" ")} exited with ${code}`));
      }
    });
  });
}

async function stopProcess(child) {
  if (!child || child.exitCode !== null) {
    return;
  }

  if (process.platform === "win32") {
    await runDetachedCommand("taskkill", [
      "/PID",
      String(child.pid),
      "/T",
      "/F"
    ]);
  } else {
    child.kill();
  }

  await new Promise((resolve) => {
    const timer = setTimeout(resolve, 3000);
    child.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });
  });
}

function runDetachedCommand(command, args) {
  return new Promise((resolve) => {
    const child = spawn(command, args, {
      cwd: root,
      stdio: "ignore"
    });

    child.on("error", resolve);
    child.on("exit", resolve);
  });
}

async function removeDirectory(directoryPath, options = { throwOnFailure: true }) {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    try {
      fs.rmSync(directoryPath, { recursive: true, force: true });
      return;
    } catch (error) {
      if (attempt === 9) {
        if (options.throwOnFailure) {
          throw error;
        }

        console.warn(`Warning: could not remove temporary QA directory: ${directoryPath}`);
        return;
      }

      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }
}

async function waitForHttp(targetUrl, timeoutMs, getExitCode, getLog) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    if (getExitCode() !== null) {
      throw new Error(`Next server exited early.\n${getLog()}`);
    }

    try {
      const response = await fetch(targetUrl);
      if (response.ok) {
        return;
      }
    } catch {
      // Keep polling until Next has finished booting.
    }

    await new Promise((resolve) => setTimeout(resolve, 750));
  }

  throw new Error(`Timed out waiting for ${targetUrl}.\n${getLog()}`);
}

function assertInsideWorkspace(targetPath) {
  const relative = path.relative(root, targetPath);

  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(`Refusing to write outside the workspace: ${targetPath}`);
  }
}
