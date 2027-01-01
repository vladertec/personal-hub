import type { IconName } from "@/components/icons";
import type { Tone } from "@/components/tones";
import type { L10n } from "@/lib/types";

export interface BenchmarkSection {
  slug: "overview" | "tests" | "progress" | "compare" | "choose";
  icon: IconName;
  emoji: string;
  tone: Tone;
  title: L10n;
  intro: L10n;
}

const t = (en: string, uk: string, ru: string): L10n => ({ en, uk, ru });

export const BENCHMARK_SECTIONS: BenchmarkSection[] = [
  {
    slug: "overview", icon: "overview", emoji: "🏆", tone: "technology",
    title: t("AI Overview", "Огляд ШІ", "Обзор ИИ"),
    intro: t("Which model leads now, by how much and in what: GPT, Claude or Gemini.", "Яка модель зараз лідирує, наскільки і в чому: GPT, Claude чи Gemini.", "Какая модель сейчас лидирует, насколько и в чём: GPT, Claude или Gemini."),
  },
  {
    slug: "tests", icon: "tests", emoji: "🧪", tone: "markets",
    title: t("Benchmarks", "Бенчмарки", "Бенчмарки"),
    intro: t("Results by area, with the conditions of every test in plain words.", "Результати за напрямками з умовами кожного тесту простою мовою.", "Результаты по направлениям с условиями каждого теста простым языком."),
  },
  {
    slug: "progress", icon: "progress", emoji: "📈", tone: "economy",
    title: t("Progress and leadership", "Прогрес і лідерство", "Прогресс и лидерство"),
    intro: t("Who led when, what a new generation adds and how fast intelligence gets cheaper.", "Хто коли лідирував, що додає нове покоління і як швидко дешевшає інтелект.", "Кто когда лидировал, что добавляет новое поколение и как быстро дешевеет интеллект."),
  },
  {
    slug: "compare", icon: "compare", emoji: "⚖️", tone: "trade",
    title: t("Compare models", "Порівняння моделей", "Сравнение моделей"),
    intro: t("Up to four models side by side, only on the tests they share.", "До чотирьох моделей поруч, лише на спільних тестах.", "До четырёх моделей рядом, только на общих тестах."),
  },
  {
    slug: "choose", icon: "choose", emoji: "🧭", tone: "jobs",
    title: t("Which model to use", "Яку модель обрати", "Какую модель выбрать"),
    intro: t("The best model for eight kinds of work, with reasons, limits and price.", "Найкраща модель для восьми видів роботи: чому, які межі і скільки коштує.", "Лучшая модель для восьми видов работы: почему, какие пределы и сколько стоит."),
  },
];

export const getSection = (slug: string) => BENCHMARK_SECTIONS.find((s) => s.slug === slug);
