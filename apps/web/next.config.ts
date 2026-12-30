import { execSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const webDir = dirname(fileURLToPath(import.meta.url));
const repoDir = join(webDir, "..", "..");

type BuildInfo = { id: string; git: string; builtAt: string };

function loadBuildInfo(): BuildInfo {
  const path = join(webDir, ".build-info.json");
  if (existsSync(path)) {
    try {
      const parsed = JSON.parse(readFileSync(path, "utf8")) as BuildInfo;
      if (parsed?.id && parsed?.git && parsed?.builtAt) return parsed;
    } catch {
      /* rewrite below */
    }
  }
  let git = "unknown";
  try {
    git = execSync("git rev-parse --short HEAD", {
      encoding: "utf8",
      cwd: repoDir,
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    /* not a git checkout */
  }
  const builtAt = new Date().toISOString();
  const info: BuildInfo = {
    id: `${git}-${Date.now().toString(36)}`,
    git,
    builtAt,
  };
  try {
    writeFileSync(path, `${JSON.stringify(info, null, 2)}\n`, "utf8");
  } catch {
    /* read-only fs */
  }
  return info;
}

const buildInfo = loadBuildInfo();

const nextConfig: NextConfig = {
  transpilePackages: ["@restless/enigma"],
  env: {
    NEXT_PUBLIC_BUILD_ID: buildInfo.id,
    NEXT_PUBLIC_BUILD_GIT: buildInfo.git,
    NEXT_PUBLIC_BUILD_AT: buildInfo.builtAt,
  },
};

export default nextConfig;
