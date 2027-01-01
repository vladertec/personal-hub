import {
  Activity,
  Banknote,
  Bitcoin,
  BookOpen,
  BriefcaseBusiness,
  Compass,
  Cpu,
  Factory,
  Gauge,
  Gem,
  GitCompareArrows,
  Globe,
  Hexagon,
  LayoutDashboard,
  LineChart,
  ListChecks,
  type LucideIcon,
  Percent,
  Pickaxe,
  Search,
  Ship,
  Swords,
  Trophy,
  TrendingUp,
  Umbrella,
  Users,
} from "lucide-react";

/** Names stored in workspace config. The component map lives here so config stays free of icon imports. */
export const ICONS = {
  hub: Hexagon,
  globe: Globe,
  overview: LayoutDashboard,
  ai: Cpu,
  markets: LineChart,
  economy: Factory,
  labor: Users,
  inflation: Percent,
  recession: Umbrella,
  trade: Ship,
  metals: Pickaxe,
  geopolitics: Swords,
  luxury: Gem,
  bitcoin: Bitcoin,
  technical: Activity,
  gauge: Gauge,
  work: BriefcaseBusiness,
  search: Search,
  pay: Banknote,
  guide: BookOpen,
  trophy: Trophy,
  tests: ListChecks,
  progress: TrendingUp,
  compare: GitCompareArrows,
  choose: Compass,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICONS;

export function AppIcon({ name, size = 16, className }: { name: IconName; size?: number; className?: string }) {
  const Icon = ICONS[name];
  return <Icon size={size} strokeWidth={1.9} className={className} aria-hidden />;
}
