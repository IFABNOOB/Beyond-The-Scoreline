import { spawn } from "node:child_process";

const root = process.cwd();
const port = Number(process.env.SMOKE_PORT ?? 3050);
const url = `http://127.0.0.1:${port}`;
const requiredText = [
  "Production System",
  "Beyond The Scoreline",
  "Video Idea Database",
  "Football content desk",
  "Pipeline",
  "Search ideas",
  "Local workspace",
  "Backup Data",
  "Restore Data"
];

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
  const response = await fetch(url);
  const html = await response.text();
  const missing = requiredText.filter((text) => !html.includes(text));

  if (response.status !== 200 || missing.length > 0) {
    console.error("Production smoke verification failed.");
    console.error(`Status: ${response.status}`);
    if (missing.length > 0) {
      console.error(`Missing page text: ${missing.join(", ")}`);
    }
    process.exitCode = 1;
  } else {
    console.log(`Production smoke verification passed at ${url}.`);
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
