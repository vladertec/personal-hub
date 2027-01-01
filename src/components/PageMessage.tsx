"use client";

import type { ReactNode } from "react";
import { NavLink } from "@/components/NavLink";
import { useT } from "@/lib/settings";
import { PROJECTS } from "@/workspaces/registry";

/** Shown in place of a page that does not exist or has failed. */
export function PageMessage({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  const { tl } = useT();
  return (
    <main className="mx-auto max-w-xl space-y-4 px-5 py-20">
      <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
      <p className="copy text-sm text-muted">{body}</p>
      <div className="flex flex-wrap items-center gap-2">
        {action}
        {PROJECTS.map((p) => (
          <NavLink key={p.slug} href={`/${p.slug}/${p.defaultPage}`} className="inline-flex min-h-9 items-center rounded-lg border border-border px-3 text-[13px] text-muted transition-colors hover:text-text pointer-coarse:min-h-11">
            {tl(p.title)}
          </NavLink>
        ))}
      </div>
    </main>
  );
}
