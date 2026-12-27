import type { Metadata } from "next";
import type { L10n, Lang } from "./types";

export const SITE_NAME = "Personal Hub";

const PREVIEW = { url: "/opengraph-image", width: 1200, height: 630, alt: SITE_NAME };

/** Public address. Vercel names its own; another host sets SITE_URL. */
export function siteUrl(): URL {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return new URL(process.env.SITE_URL || (vercel ? `https://${vercel}` : "http://localhost:3000"));
}

/** Title and description of one page, for the browser tab and for a link sent in a message. */
export function pageMeta(lang: Lang, title: L10n, description: L10n): Metadata {
  const texts = { title: title[lang], description: description[lang] };
  return {
    ...texts,
    openGraph: { ...texts, siteName: SITE_NAME, type: "website", images: PREVIEW, locale: { en: "en_GB", uk: "uk_UA", ru: "ru_RU" }[lang] },
    twitter: { card: "summary_large_image", ...texts, images: PREVIEW },
  };
}
