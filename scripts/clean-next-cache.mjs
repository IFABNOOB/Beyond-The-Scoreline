import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const nextDir = path.join(root, ".next");

assertInsideWorkspace(nextDir);

if (!fs.existsSync(nextDir)) {
  process.exit(0);
}

await removeDirectory(nextDir);

if (fs.existsSync(nextDir)) {
  throw new Error(
    "Could not remove .next. Close any running Next.js server or browser QA process, then rerun the command."
  );
}

console.log("Cleaned .next build directory.");

function assertInsideWorkspace(targetPath) {
  const resolvedRoot = path.resolve(root);
  const resolvedTarget = path.resolve(targetPath);

  if (
    resolvedTarget !== resolvedRoot &&
    !resolvedTarget.startsWith(`${resolvedRoot}${path.sep}`)
  ) {
    throw new Error(`Refusing to remove path outside workspace: ${resolvedTarget}`);
  }
}

async function removeDirectory(directoryPath) {
  let lastError;

  for (let attempt = 0; attempt < 20; attempt += 1) {
    try {
      fs.rmSync(directoryPath, { recursive: true, force: true });
      return;
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 500));
    }
  }

  throw lastError;
}
