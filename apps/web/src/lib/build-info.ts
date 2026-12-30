/**
 * Build identity baked in at `next build` (see next.config.ts env injection).
 * Visible in the UI footer chip and at GET /api/build.
 */

export type BuildInfo = {
  /** Short unique id: `<git>-<base36 timestamp>` */
  id: string;
  git: string;
  builtAt: string;
};

export const BUILD_INFO: BuildInfo = {
  id: process.env.NEXT_PUBLIC_BUILD_ID ?? "dev",
  git: process.env.NEXT_PUBLIC_BUILD_GIT ?? "unknown",
  builtAt: process.env.NEXT_PUBLIC_BUILD_AT ?? "unknown",
};
