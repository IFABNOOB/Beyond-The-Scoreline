import { spawn } from "node:child_process";

const root = process.cwd();

const npmCommand = getNpmCommand();

const steps = [
  {
    label: "MVP contract",
    command: npmCommand.command,
    args: [...npmCommand.args, "run", "verify:mvp"]
  },
  {
    label: "Backup format",
    command: npmCommand.command,
    args: [...npmCommand.args, "run", "verify:backup"]
  },
  {
    label: "Domain behavior",
    command: npmCommand.command,
    args: [...npmCommand.args, "run", "verify:domain"]
  },
  {
    label: "Offline runtime",
    command: npmCommand.command,
    args: [...npmCommand.args, "run", "verify:offline"]
  },
  {
    label: "Optional cloud readiness",
    command: npmCommand.command,
    args: [...npmCommand.args, "run", "verify:cloud-readiness"]
  },
  {
    label: "ESLint",
    command: npmCommand.command,
    args: [...npmCommand.args, "run", "lint"]
  },
  {
    label: "TypeScript",
    command: process.execPath,
    args: ["node_modules/typescript/bin/tsc", "--noEmit"]
  },
  {
    label: "Production build",
    command: npmCommand.command,
    args: [...npmCommand.args, "run", "build"]
  },
  {
    label: "Production HTTP smoke",
    command: npmCommand.command,
    args: [...npmCommand.args, "run", "verify:prod"],
    env: { SKIP_BUILD: "1" }
  },
  {
    label: "Browser workflow QA",
    command: npmCommand.command,
    args: [...npmCommand.args, "run", "qa:workflow"],
    env: { SKIP_BUILD: "1" }
  },
  {
    label: "Desktop/mobile screenshots",
    command: npmCommand.command,
    args: [...npmCommand.args, "run", "qa:screenshots"],
    env: { SKIP_BUILD: "1" }
  }
];

for (const step of steps) {
  console.log(`\n== ${step.label} ==`);
  await runStep(step);
}

console.log("\nLocal verification suite passed.");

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

function runStep(step) {
  return new Promise((resolve, reject) => {
    const child = spawn(step.command, step.args, {
      cwd: root,
      env: {
        ...process.env,
        ...(step.env ?? {})
      },
      stdio: "inherit"
    });

    child.on("error", reject);
    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(`${step.label} failed with exit code ${code}.`));
      }
    });
  });
}
