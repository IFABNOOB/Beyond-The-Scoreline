import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const port = Number(process.env.SMOKE_PORT ?? 3051);
const url = `http://127.0.0.1:${port}`;
const outputDir = path.join(root, ".qa-screenshots");

assertInsideWorkspace(outputDir);
fs.rmSync(outputDir, { recursive: true, force: true });
fs.mkdirSync(outputDir, { recursive: true });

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
    String(port)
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

try {
  await waitForHttp(url, 30000);

  const browserPath = findBrowserPath();
  const captures = [
    { label: "desktop", width: 1440, height: 1100 },
    { label: "mobile", width: 390, height: 900 }
  ];

  for (const capture of captures) {
    const screenshotPath = path.join(outputDir, `${capture.label}.png`);
    const profileDir = path.join(outputDir, `${capture.label}-profile`);
    assertInsideWorkspace(profileDir);

    await runCommand(browserPath, [
      ...getHeadlessBrowserFlags(),
      "--no-first-run",
      "--no-default-browser-check",
      `--user-data-dir=${profileDir}`,
      `--window-size=${capture.width},${capture.height}`,
      "--virtual-time-budget=3000",
      `--screenshot=${screenshotPath}`,
      url
    ]);

    fs.rmSync(profileDir, { recursive: true, force: true });

    const stats = fs.statSync(screenshotPath);
    if (stats.size < 5000) {
      throw new Error(`${screenshotPath} looks too small to be a useful screenshot.`);
    }

    console.log(`${capture.label}: ${screenshotPath}`);
  }
} finally {
  server.kill();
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

async function waitForHttp(targetUrl, timeoutMs) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    if (server.exitCode !== null) {
      throw new Error(`Next server exited early.\n${serverLog}`);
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

  throw new Error(`Timed out waiting for ${targetUrl}.\n${serverLog}`);
}

function assertInsideWorkspace(targetPath) {
  const relative = path.relative(root, targetPath);

  if (relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error(`Refusing to write outside the workspace: ${targetPath}`);
  }
}
