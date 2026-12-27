"use client";

import { logoSlug } from "@/workspaces/world-statistics/config/logos";

function initials(name: string): string {
  const parts = name.replace(/[().]/g, "").split(/\s+/).filter(Boolean);
  const letters = (parts.length > 1 ? parts.slice(0, 2) : parts).map((w) => w[0] ?? "");
  return letters.join("").toUpperCase().slice(0, 2) || "•";
}

/** Logo when we have a local file, otherwise the company initials. Never a broken image. */
export function CompanyMark({ symbol, name, size = 28 }: { symbol: string; name: string; size?: number }) {
  const slug = logoSlug(symbol);
  if (slug) {
    return (
      // The name is already next to the mark, so the image is decorative.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={`/logos/${slug}.svg`} alt="" width={size} height={size} className="shrink-0 rounded-md bg-white p-0.5" />
    );
  }
  return (
    <span
      className="grid shrink-0 place-items-center rounded-md bg-panel-2 font-semibold text-muted"
      style={{ width: size, height: size, fontSize: size < 24 ? 9 : 11 }}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}
