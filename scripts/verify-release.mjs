import { spawn } from "node:child_process";

const root = process.cwd();
const npmCommand = getNpmCommand();
const includeCloudVerification = process.env.VERIFY_CLOUD === "1";

const steps = [
  {
    label: "Local MVP verification",
    command: npmCommand.command,
    args: [...npmCommand.args, "run", "verify:local"]
  }
];

if (includeCloudVerification) {
  steps.push({
    label: "Optional live Supabase verification",
    command: npmCommand.command,
    args: [...npmCommand.args, "run", "verify:supabase"]
  });
}

for (const step of steps) {
  console.log(`\n== ${step.label} ==`);
  await runStep(step);
}

if (!includeCloudVerification) {
  console.log("\nSkipped optional Supabase verification. Set VERIFY_CLOUD=1 to include it.");
}

console.log("\nRelease verification passed.");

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
