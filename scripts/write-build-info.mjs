#!/usr/bin/env node
/**
 * Write a single build identity for each Next.js build/dev start.
 * Shared by GET /api/build and the UI build-id chip.
 */
import { execSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const webDir = join(repoRoot, "apps", "web");

let git = "unknown";
try {
  git = execSync("git rev-parse --short HEAD", {
    encoding: "utf8",
    cwd: repoRoot,
    stdio: ["ignore", "pipe", "ignore"],
  }).trim();
} catch {
  /* not a git checkout */
}

const builtAt = new Date().toISOString();
const nonce = Date.now().toString(36);
const info = {
  id: `${git}-${nonce}`,
  git,
  builtAt,
};

const out = join(webDir, ".build-info.json");
writeFileSync(out, `${JSON.stringify(info, null, 2)}\n`, "utf8");
console.log(`build id: ${info.id}`);
