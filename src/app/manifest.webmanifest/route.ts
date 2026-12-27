import type { MetadataRoute } from "next";
import { SITE_NAME } from "@/lib/site";

export const dynamic = "force-static";

const MANIFEST: MetadataRoute.Manifest = {
  id: "/",
  name: SITE_NAME,
  short_name: "Hub",
  start_url: "/",
  display: "standalone",
  background_color: "#0b1220",
  theme_color: "#0b1220",
  icons: [
    { src: "/icon.svg", sizes: "any", type: "image/svg+xml" },
    { src: "/apple-icon", sizes: "180x180", type: "image/png" },
  ],
};

/** Lets a phone keep the hub on its home screen and open it without the browser bar. */
export function GET(): Response {
  return new Response(JSON.stringify(MANIFEST), { headers: { "Content-Type": "application/manifest+json" } });
}
