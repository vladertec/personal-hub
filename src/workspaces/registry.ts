import type { IconName } from "@/components/icons";
import type { Tone } from "@/components/tones";
import type { L10n } from "@/lib/types";
import { BENCHMARK_SECTIONS } from "./benchmarks/config/sections";
import { SECTIONS as CRYPTO_SECTIONS } from "./crypto-intelligence/config/sections";
import { SWEDEN_SECTIONS } from "./sweden/config/sections";
import { SECTIONS } from "./world-statistics/config/sections";

export interface ProjectNavItem {
  slug: string;
  icon: IconName;
  /** Colour of the page: its icon, its header and its charts. */
  tone: Tone;
  title: L10n;
}

export interface ProjectDef {
  /** URL segment: the project lives at /<slug>/... */
  slug: string;
  title: L10n;
  /** Used where space is tight, such as the phone tab bar. */
  shortTitle?: L10n;
  icon: IconName;
  /** Page opened the first time the project is visited. */
  defaultPage: string;
  /** Sidebar pages, each at /<slug>/<page slug>. A project with one page has no sidebar. */
  nav: ProjectNavItem[];
}

const item = ({ slug, icon, tone, title }: ProjectNavItem): ProjectNavItem => ({ slug, icon, tone, title });

/*
 * To add a new project:
 *   1. Create src/workspaces/<slug>/ with config/, components/ and, if it needs data, services/.
 *   2. Add an entry here. It shows up in the top switcher.
 *   3. Add a thin route at src/app/[lang]/<slug>/ that renders <ProjectShell>.
 *   4. useApi() inside that shell is what the top-bar refresh button reloads.
 * Shared UI, translations and data providers stay in src/components, src/shared and src/lib.
 */
export const PROJECTS: ProjectDef[] = [
  {
    slug: "world-statistics",
    title: { en: "World Statistics", uk: "Світова статистика", ru: "Мировая статистика" },
    shortTitle: { en: "World", uk: "Світ", ru: "Мир" },
    icon: "globe",
    defaultPage: "overview",
    nav: SECTIONS.map(item),
  },
  {
    slug: "crypto-intelligence",
    title: { en: "Crypto Intelligence", uk: "Криптоаналітика", ru: "Криптоаналитика" },
    shortTitle: { en: "Crypto", uk: "Крипто", ru: "Крипто" },
    icon: "bitcoin",
    defaultPage: "overview",
    nav: CRYPTO_SECTIONS.map(item),
  },
  {
    slug: "sweden",
    title: { en: "Sweden", uk: "Швеція", ru: "Швеция" },
    icon: "work",
    defaultPage: "overview",
    nav: SWEDEN_SECTIONS.map(item),
  },
  {
    slug: "benchmarks",
    title: { en: "AI Radar", uk: "AI Radar", ru: "AI Radar" },
    icon: "trophy",
    defaultPage: "overview",
    nav: BENCHMARK_SECTIONS.map(item),
  },
];

/** The first page of the hub. Every new visit starts here. */
export const HOME = `/${PROJECTS[0].slug}/${PROJECTS[0].defaultPage}`;

export function getProject(slug: string) {
  return PROJECTS.find((p) => p.slug === slug);
}

/** The page a project was left on, if it still exists. */
export function currentPath(project: ProjectDef, last: string | undefined): string {
  const page = last?.split("?")[0].split("/")[2];
  return last && project.nav.some((item) => item.slug === page) ? last : `/${project.slug}/${project.defaultPage}`;
}
