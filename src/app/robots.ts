import type { MetadataRoute } from "next";

/**
 * Crawlers may ask, and every answer tells them not to index or follow anything (next.config.ts).
 * An address blocked here would never show them that, and could still be listed by its links.
 */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" } };
}
