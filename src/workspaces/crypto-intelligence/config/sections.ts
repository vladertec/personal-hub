import type { IconName } from "@/components/icons";
import type { Tone } from "@/components/tones";
import type { L10n } from "@/lib/types";

export interface CryptoSection {
  slug: "overview" | "trend" | "mood";
  icon: IconName;
  emoji: string;
  tone: Tone;
  title: L10n;
  intro: L10n;
}

const t = (en: string, uk: string, ru: string): L10n => ({ en, uk, ru });

export const SECTIONS: CryptoSection[] = [
  {
    slug: "overview", icon: "bitcoin", emoji: "🪙", tone: "crypto",
    title: t("Crypto market", "Крипторинок", "Крипторынок"),
    intro: t("Bitcoin, Ethereum, BNB and the size of the whole market.", "Bitcoin, Ethereum, BNB і розмір усього ринку.", "Bitcoin, Ethereum, BNB и размер всего рынка."),
  },
  {
    slug: "trend", icon: "technical", emoji: "🧗", tone: "markets",
    title: t("Trend", "Тренд", "Тренд"),
    intro: t("Is the price above or below its usual path, and how fast has it moved?", "Ціна вища чи нижча за свій звичний шлях і як швидко вона рухалася?", "Цена выше или ниже своего обычного пути и как быстро она двигалась?"),
  },
  {
    slug: "mood", icon: "gauge", emoji: "🎭", tone: "jobs",
    title: t("Mood and risk", "Настрій і ризик", "Настроение и риск"),
    intro: t("Fear or greed, how hard prices swing, and whether money is coming in.", "Страх чи жадібність, як сильно коливаються ціни і чи надходять гроші.", "Страх или жадность, как сильно колеблются цены и приходят ли деньги."),
  },
];

export const getSection = (slug: string) => SECTIONS.find((s) => s.slug === slug);
