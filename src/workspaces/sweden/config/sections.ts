import type { IconName } from "@/components/icons";
import type { Tone } from "@/components/tones";
import type { L10n } from "@/lib/types";

export interface SwedenSection {
  slug: "overview" | "vacancies" | "pay" | "ai" | "guide";
  icon: IconName;
  emoji: string;
  tone: Tone;
  title: L10n;
  intro: L10n;
}

const t = (en: string, uk: string, ru: string): L10n => ({ en, uk, ru });

export const SWEDEN_SECTIONS: SwedenSection[] = [
  {
    slug: "overview", icon: "overview", emoji: "🇸🇪", tone: "jobs",
    title: t("IT job market", "Ринок праці в ІТ", "Рынок труда в ИТ"),
    intro: t("Is it getting easier or harder to find an IT job in Stockholm and in Sweden?", "Чи стає легше знайти роботу в ІТ у Стокгольмі та у Швеції?", "Становится ли легче найти работу в ИТ в Стокгольме и в Швеции?"),
  },
  {
    slug: "vacancies", icon: "search", emoji: "🔎", tone: "markets",
    title: t("Vacancies", "Вакансії", "Вакансии"),
    intro: t("Open IT jobs by profession and technology, with links to the ads.", "Відкриті ІТ-вакансії за професіями й технологіями, з посиланнями на оголошення.", "Открытые ИТ-вакансии по профессиям и технологиям, со ссылками на объявления."),
  },
  {
    slug: "pay", icon: "pay", emoji: "💰", tone: "prices",
    title: t("Pay", "Зарплати", "Зарплаты"),
    intro: t("What IT professions pay, and how much is left after tax in Stockholm.", "Скільки платять ІТ-професії і скільки лишається після податку в Стокгольмі.", "Сколько платят ИТ-профессии и сколько остаётся после налога в Стокгольме."),
  },
  {
    slug: "ai", icon: "ai", emoji: "🤖", tone: "technology",
    title: t("AI at work", "ШІ в роботі", "ИИ в работе"),
    intro: t("How often employers ask for AI, in which professions, and who uses it.", "Як часто роботодавці згадують ШІ, у яких професіях і хто ним користується.", "Как часто работодатели упоминают ИИ, в каких профессиях и кто им пользуется."),
  },
  {
    slug: "guide", icon: "guide", emoji: "🧭", tone: "trade",
    title: t("Good to know", "Що варто знати", "Что стоит знать"),
    intro: t("Contract, notice, unemployment insurance and work permit, in short.", "Договір, звільнення, страхування від безробіття й дозвіл на роботу, коротко.", "Договор, увольнение, страхование от безработицы и разрешение на работу, коротко."),
  },
];

export const getSection = (slug: string) => SWEDEN_SECTIONS.find((s) => s.slug === slug);
