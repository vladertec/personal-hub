import type { Metadata } from "next";
import type { L10n, Lang } from "./types";

export const SITE_NAME = "Personal Hub";

/** What a shared link says. The page in front-door/ repeats it for everybody who may not come in. */
export const PREVIEW = {
  title: `${SITE_NAME} | Global Intelligence`,
  description:
    "A personal window into the global economy, technology and financial markets. Explore the signals behind the headlines and the trends shaping tomorrow.",
  image: { url: "/preview.jpg", width: 1200, height: 630, alt: "Personal Hub, Global Intelligence" },
};

/** Address to share. Vercel names its own; another host, or a hub with a front door, sets SITE_URL. */
export function siteUrl(): URL {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return new URL(process.env.SITE_URL || (vercel ? `https://${vercel}` : "http://localhost:3000"));
}

/** Title and description of one page, and the address that a phone puts into a message. */
export function pageMeta(lang: Lang, path: string, page: { title: L10n; intro: L10n }): Metadata {
  const { title, description, image } = PREVIEW;
  return {
    title: page.title[lang],
    description: page.intro[lang],
    alternates: { canonical: path },
    openGraph: { title, description, url: path, siteName: SITE_NAME, type: "website", images: image },
    twitter: { card: "summary_large_image", title, description, images: image },
  };
}
