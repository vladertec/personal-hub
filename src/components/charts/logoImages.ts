"use client";

import { useEffect, useState } from "react";
import { logoSlug } from "@/workspaces/world-statistics/config/logos";

const cache = new Map<string, Promise<string | null>>();

/** Draws the SVG onto a small white plate so a black mark stays visible on a green or red tile. */
function rasterize(slug: string): Promise<string | null> {
  return fetch(`/logos/${slug}.svg`)
    .then(async (res) => {
      if (!res.ok) return null;
      let svg = await res.text();
      if (!svg.includes("<svg")) return null;
      svg = svg.replace("<svg ", '<svg width="64" height="64" ');
      const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
      try {
        return await new Promise<string | null>((resolve) => {
          const img = new Image();
          img.onload = () => {
            const canvas = document.createElement("canvas");
            canvas.width = canvas.height = 64;
            const ctx = canvas.getContext("2d");
            if (!ctx) return resolve(null);
            ctx.fillStyle = "#ffffff";
            ctx.beginPath();
            ctx.roundRect(2, 2, 60, 60, 12);
            ctx.fill();
            ctx.drawImage(img, 14, 14, 36, 36);
            resolve(canvas.toDataURL("image/png"));
          };
          img.onerror = () => resolve(null);
          img.src = url;
        });
      } finally {
        URL.revokeObjectURL(url);
      }
    })
    .catch(() => null);
}

export function logoPng(symbol: string): Promise<string | null> {
  const slug = logoSlug(symbol);
  if (!slug) return Promise.resolve(null);
  let pending = cache.get(slug);
  if (!pending) {
    pending = rasterize(slug);
    cache.set(slug, pending);
  }
  return pending;
}

/** Local logo images keyed by ticker. Symbols without a permitted file are absent. */
export function useLogoImages(symbols: string[]): Record<string, string> {
  const key = [...new Set(symbols)].sort().join("|");
  const [images, setImages] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancel = false;
    const list = key ? key.split("|") : [];
    Promise.all(list.map(async (symbol) => [symbol, await logoPng(symbol)] as const)).then((pairs) => {
      if (cancel) return;
      const next: Record<string, string> = {};
      for (const [symbol, png] of pairs) if (png) next[symbol] = png;
      setImages(next);
    });
    return () => {
      cancel = true;
    };
  }, [key]);

  return images;
}
