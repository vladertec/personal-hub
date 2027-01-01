"use client";

import { Menu, RefreshCw } from "lucide-react";
import { NavLink } from "@/components/NavLink";
import { AppIcon } from "@/components/icons";
import { fmtClock } from "@/lib/format";
import { setNavDrawer, useNavDrawer } from "@/lib/navDrawer";
import { usePath } from "@/lib/query";
import { useWorkspaceRefresh } from "@/lib/refresh";
import { useT } from "@/lib/settings";
import { usePersistentState } from "@/lib/usePersistentState";
import { currentPath, PROJECTS, type ProjectDef } from "@/workspaces/registry";
import { Preferences } from "./Preferences";

const NO_PATHS: Record<string, string> = {};

function useProjectLinks() {
  const pathname = usePath();
  const [lastPaths] = usePersistentState("ph.lastPaths", NO_PATHS);
  const active = PROJECTS.find((p) => pathname === `/${p.slug}` || pathname.startsWith(`/${p.slug}/`));
  const hrefOf = (p: ProjectDef) => currentPath(p, lastPaths[p.slug]);
  return { active, hrefOf };
}

export function TopBar() {
  const { t, tl, lang } = useT();
  const { active, hrefOf } = useProjectLinks();
  const drawerOpen = useNavDrawer();
  const { updatedAt, refreshing, hasTasks, refresh } = useWorkspaceRefresh(active?.slug ?? null);
  const clock = updatedAt === null ? "" : fmtClock(updatedAt, lang);
  const updatedLabel = clock ? t("lastUpdated", { time: clock }) : "";

  return (
    <>
      <a href="#content" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-panel focus:px-3 focus:py-2 focus:text-sm">
        {t("skipToContent")}
      </a>
      <header className="sticky top-0 z-30 flex h-(--bar) items-center gap-2 border-b border-border bg-bg px-2 sm:gap-3 sm:px-4">
        {active && (
          <button
            type="button"
            onClick={() => setNavDrawer(true)}
            aria-label={t("openMenu")}
            aria-expanded={drawerOpen}
            className="grid h-12 w-12 shrink-0 place-items-center rounded-xl text-muted transition-colors hover:text-text lg:hidden"
          >
            <Menu size={22} aria-hidden />
          </button>
        )}
        <NavLink href="/" prefetch={false} aria-label={t("appName")} className="flex shrink-0 items-center gap-2 text-sm font-semibold tracking-tight">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent/15 text-accent lg:h-6 lg:w-6 lg:rounded-md">
            <AppIcon name="hub" className="size-[18px] lg:size-3.5" />
          </span>
          <span className="hidden xl:inline">{t("appName")}</span>
        </NavLink>

        {/* Phones switch projects in the bottom bar, so the name alone is enough here. */}
        <p className="min-w-0 truncate text-base font-medium md:hidden">{active ? tl(active.title) : t("appName")}</p>
        <nav aria-label={t("projects")} className="hidden min-w-0 items-center gap-1 md:flex">
          {PROJECTS.map((p) => (
            <NavLink
              key={p.slug}
              href={hrefOf(p)}
              aria-current={active?.slug === p.slug ? "true" : undefined}
              className={`flex min-h-10 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-base transition-colors lg:min-h-8 lg:px-2.5 lg:text-sm duration-150 ${
                active?.slug === p.slug ? "bg-panel-2 text-text" : "text-muted hover:text-text"
              }`}
            >
              {/* Five names fill the bar of a tablet held upright, so they stand there without icons. */}
              <span className="max-lg:hidden"><AppIcon name={p.icon} size={15} /></span>
              <span className="xl:hidden">{tl(p.shortTitle ?? p.title)}</span>
              <span className="hidden xl:inline">{tl(p.title)}</span>
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-2">
          {active && (
            <div className="flex items-center gap-1.5">
              {updatedLabel && (
                <p className="text-[13px] leading-none tabular-nums text-faint lg:text-[11px]" title={updatedLabel}>
                  <span className="hidden xl:inline">{updatedLabel}</span>
                  <time className="xl:hidden" dateTime={new Date(updatedAt!).toISOString()}>{clock}</time>
                </p>
              )}
              <button
                type="button"
                onClick={() => void refresh()}
                disabled={refreshing || !hasTasks}
                aria-label={t("refresh")}
                aria-busy={refreshing}
                title={t("refresh")}
                className={`grid h-11 w-11 place-items-center rounded-xl text-muted transition-colors duration-150 hover:text-text disabled:cursor-default lg:h-8 lg:w-8 lg:rounded-lg ${refreshing ? "disabled:opacity-100" : "disabled:opacity-40"}`}
              >
                <RefreshCw aria-hidden className={`size-[18px] lg:size-[15px] ${refreshing ? "motion-safe:animate-spin" : ""}`} />
              </button>
            </div>
          )}
          <div className="hidden sm:block">
            <Preferences />
          </div>
        </div>
      </header>
    </>
  );
}

/** Project switcher within thumb reach on phones. */
export function BottomBar() {
  const { t, tl } = useT();
  const { active, hrefOf } = useProjectLinks();
  return (
    <nav aria-label={t("projects")} className="fixed inset-x-0 bottom-0 z-30 grid auto-cols-fr grid-flow-col border-t border-border bg-bg pb-[env(safe-area-inset-bottom)] md:hidden">
      {PROJECTS.map((p) => {
        const on = active?.slug === p.slug;
        return (
          <NavLink
            key={p.slug}
            href={hrefOf(p)}
            aria-current={on ? "true" : undefined}
            className={`flex min-h-14 flex-col items-center justify-center gap-1 px-1 text-center text-[11px] leading-tight transition-colors duration-150 ${on ? "text-accent" : "text-muted"}`}
          >
            <AppIcon name={p.icon} size={18} />
            {tl(p.shortTitle ?? p.title)}
          </NavLink>
        );
      })}
    </nav>
  );
}
