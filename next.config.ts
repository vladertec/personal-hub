import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";
import { BROWSER_ORIGINS } from "./src/lib/data/access";
import { PROJECTS } from "./src/workspaces/registry";

/** The last-resort copies are read by path, so the build has to be told to ship them. */
const SNAPSHOTS = ["./data/snapshots/**"];

/** The same for every worker of one build, and new as soon as any file of the program changes. */
function fingerprint(): string {
  const hash = createHash("sha1");
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(file);
      else hash.update(entry.name).update(readFileSync(file));
    }
  };
  walk(path.join(process.cwd(), "src"));
  return hash.digest("hex").slice(0, 10);
}

/** A private hub. The header covers every answer, also pictures and data; the pages repeat it in a tag. */
const PRIVATE = { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive, nosnippet, noimageindex" };

/** The page may run and load only what belongs to the hub itself, and ask only the hub and a few publishers. Development needs eval for its live updates. */
const POLICY = {
  key: "Content-Security-Policy",
  value: ["default-src 'self'", "script-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self' data:", `connect-src 'self' ${BROWSER_ORIGINS.join(" ")}`, "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'self'"].join("; "),
};

const nextConfig: NextConfig = {
  // The development badge would otherwise sit on the logo.
  devIndicators: { position: "bottom-right" },
  poweredByHeader: false,
  env: { NEXT_PUBLIC_BUILD: fingerprint() },
  outputFileTracingIncludes: {
    "/api/indicator": SNAPSHOTS,
    "/api/series": SNAPSHOTS,
    "/api/pulse": SNAPSHOTS,
    "/api/cron/series": SNAPSHOTS,
  },
  redirects: async () => [
    { source: "/", destination: `/${PROJECTS[0].slug}/${PROJECTS[0].defaultPage}`, permanent: false },
    ...PROJECTS.map((p) => ({ source: `/${p.slug}`, destination: `/${p.slug}/${p.defaultPage}`, permanent: false })),
  ],
  headers: async () => [
    // Every route under /api answers with JSON. Next sets the type of a route too late for its own
    // compression, and sends the answer four to five times as large as needed.
    { source: "/api/:path*", headers: [{ key: "Content-Type", value: "application/json" }] },
    {
      source: "/:path*",
      headers: [
        PRIVATE,
        ...(process.env.NODE_ENV === "production" ? [POLICY] : []),
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        { key: "X-Frame-Options", value: "SAMEORIGIN" },
        { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
      ],
    },
  ],
};

export default nextConfig;
