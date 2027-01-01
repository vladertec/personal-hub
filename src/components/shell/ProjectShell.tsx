"use client";

import { PanelLeftClose, PanelLeftOpen, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { NavLink } from "@/components/NavLink";
import { loadCharts } from "@/components/charts/load";
import { LogOut } from "@/components/door/LogOut";
import { AppIcon } from "@/components/icons";
import { toneStyle } from "@/components/tones";
import { setNavDrawer, useNavDrawer } from "@/lib/navDrawer";
import { usePath, useQuery } from "@/lib/query";
import { RefreshScope } from "@/lib/refresh";
import { useT } from "@/lib/settings";
import { usePersistentState } from "@/lib/usePersistentState";
import { useAhead } from "@/lib/useSettled";
import { getProject, type ProjectDef } from "@/workspaces/registry";
import { Preferences } from "./Preferences";

const NO_PATHS: Record<string, string> = {};
const AHEAD = [loadCharts];

/** Sidebar + content area shared by every project. Remembers the last visited page. */
export function ProjectShell({ slug, children }: { slug: string; children: React.ReactNode }) {
  const project = getProject(slug)!;
  const pathname = usePath();
  const search = useQuery();
  const { t, tl } = useT();
  const [, setLastPaths] = usePersistentState("ph.lastPaths", NO_PATHS);
  const [rail, setRail] = usePersistentState("ph.sidebarRail", false);

  useEffect(() => {
    const qs = search.toString();
    setLastPaths((prev) => ({ ...prev, [slug]: qs ? `${pathname}?${qs}` : pathname }));
  }, [pathname, search, slug, setLastPaths]);

  // A page that opens with a chart asks for the library itself, after its figures. The others get it while nothing else happens.
  useAhead(AHEAD);

  // Keep region, period and area when moving between sections.
  const carry = new URLSearchParams();
  for (const k of ["region", "period", "area"]) {
    const v = search.get(k);
    if (v) carry.set(k, v);
  }
  const suffix = carry.toString() ? `?${carry}` : "";
  const single = project.nav.length === 1;

  return (
    <RefreshScope id={slug}>
      <div className="flex min-h-[calc(100dvh-var(--bar))]">
        {!single && <aside
          className={`sticky top-(--bar) hidden h-[calc(100dvh-var(--bar))] shrink-0 flex-col border-r border-border transition-[width] duration-200 motion-reduce:transition-none lg:flex ${rail ? "w-14" : "w-60 3xl:w-68"}`}
        >
          <div className="min-h-0 flex-1 overflow-y-auto p-2">
            <Sections project={project} suffix={suffix} rail={rail} />
          </div>
          <div className={`flex border-t border-border ${rail ? "flex-col" : "items-center justify-between"}`}>
            <LogOut bare={rail} className="px-4" />
            <button
              type="button"
              onClick={() => setRail(!rail)}
              aria-label={t(rail ? "expandMenu" : "collapseMenu")}
              title={t(rail ? "expandMenu" : "collapseMenu")}
              className="flex min-h-10 items-center gap-2 px-4 text-xs text-faint transition-colors hover:text-text"
            >
              {rail ? <PanelLeftOpen size={16} aria-hidden /> : <PanelLeftClose size={16} aria-hidden />}
            </button>
          </div>
        </aside>}
        <Drawer title={tl(project.title)}>
          <Sections project={project} suffix={suffix} rail={false} />
        </Drawer>
        <main id="content" tabIndex={-1} className="min-w-0 flex-1 overflow-x-clip px-3 pb-24 pt-4 outline-none sm:px-5 md:pb-10 lg:px-6 lg:pt-5 3xl:px-10">
          {children}
        </main>
      </div>
    </RefreshScope>
  );
}

function Sections({ project, suffix, rail }: { project: ProjectDef; suffix: string; rail: boolean }) {
  const pathname = usePath();
  const { t, tl } = useT();
  const activeLink = useRef<HTMLAnchorElement>(null);

  useEffect(() => {
    activeLink.current?.scrollIntoView({ block: "nearest" });
  }, [pathname]);

  return (
    <nav aria-label={t("menu")}>
      <ul className="space-y-1">
        {project.nav.map((item) => {
          const active = pathname === `/${project.slug}/${item.slug}`;
          return (
            <li key={item.slug} style={toneStyle(item.tone)}>
              <NavLink
                ref={active ? activeLink : undefined}
                href={`/${project.slug}/${item.slug}${suffix}`}
                aria-current={active ? "page" : undefined}
                aria-label={rail ? tl(item.title) : undefined}
                title={rail ? tl(item.title) : undefined}
                onClick={() => setNavDrawer(false)}
                className={`flex min-h-11 items-center gap-2.5 rounded-xl text-[13px] font-medium leading-snug transition-colors duration-150 lg:min-h-10 ${rail ? "justify-center px-0" : "px-2 py-1"} ${
                  active ? "bg-panel-2 text-text" : "text-muted hover:bg-panel hover:text-text"
                }`}
              >
                <span className={`tile grid h-7 w-7 shrink-0 place-items-center rounded-lg ${active ? "ring-1 ring-[var(--tone)]" : ""}`}>
                  <AppIcon name={item.icon} size={15} />
                </span>
                {!rail && tl(item.title)}
              </NavLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Section list on phones and portrait tablets. A native dialog keeps focus and Escape right. */
function Drawer({ title, children }: { title: string; children: React.ReactNode }) {
  const open = useNavDrawer();
  const { t } = useT();
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
      // The browser would pick the first button and draw a frame around it. The menu itself takes the
      // focus instead: the first Tab still leads to the button, and only the keyboard shows the frame.
      el.focus();
    }
    if (!open && el.open) el.close();
  }, [open]);

  useEffect(() => () => setNavDrawer(false), []);

  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      aria-label={t("menu")}
      onClose={() => setNavDrawer(false)}
      onClick={(e) => {
        if (e.target === e.currentTarget) setNavDrawer(false);
      }}
      className="nav-drawer fixed inset-y-0 left-0 m-0 h-dvh max-h-none w-[min(20rem,86vw)] border-r border-border bg-bg p-0 text-text backdrop:bg-black/50 lg:hidden"
    >
      <div className="flex h-full flex-col">
        <div className="flex h-(--bar) shrink-0 items-center justify-between border-b border-border pl-4 pr-1.5">
          <h2 className="truncate text-base font-semibold">{title}</h2>
          <button type="button" onClick={() => setNavDrawer(false)} aria-label={t("close")} className="group grid h-11 w-11 shrink-0 place-items-center rounded-xl text-muted transition duration-150 hover:bg-panel-2 hover:text-text active:scale-90 active:bg-panel-2 motion-reduce:transition-none">
            <X size={22} aria-hidden className="transition-transform duration-200 group-hover:rotate-90 motion-reduce:transition-none" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">{children}</div>
        <div className="shrink-0 space-y-2 border-t border-border p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="sm:hidden"><Preferences large /></div>
          <LogOut className="w-full px-2 text-sm" />
        </div>
      </div>
    </dialog>
  );
}
