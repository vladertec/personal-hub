import type { L10n } from "@/lib/types";

const t = (en: string, uk: string, ru: string): L10n => ({ en, uk, ru });

export interface Scenario {
  id: string;
  emoji: string;
  title: L10n;
  /** What decides here. */
  needs: L10n;
  /** Tests that speak for it and how much each one counts. */
  tests: Record<string, number>;
  /** "value" recommends the best result for the money first. */
  goal: "result" | "value";
  /** What the tests do not cover. */
  caveat?: L10n;
}

/* A new scenario is one entry here. The tests are ids from config/benchmarks.ts. */
export const SCENARIOS: Scenario[] = [
  {
    id: "scratch", emoji: "🌱", goal: "result",
    title: t("A new application from scratch", "Застосунок з нуля", "Приложение с нуля"),
    needs: t("The whole application has to work, not one function.", "Має запрацювати весь застосунок, а не одна функція.", "Должно заработать всё приложение, а не одна функция."),
    tests: { "vibe-code": 3, frontierswe: 1, "terminal-bench": 1, frontiercode: 1 },
  },
  {
    id: "repository", emoji: "🏛️", goal: "result",
    title: t("Work in a large repository", "Робота з великим репозиторієм", "Работа с большим репозиторием"),
    needs: t("Finding the right place among many files and not breaking the rest.", "Знайти потрібне місце серед багатьох файлів і не зламати решту.", "Найти нужное место среди многих файлов и не сломать остальное."),
    tests: { cursorbench: 3, frontiercode: 2, "codebase-qna": 2, refactoring: 1, frontierswe: 1 },
  },
  {
    id: "debugging", emoji: "🔍", goal: "result",
    title: t("Debugging and code review", "Налагодження і рев'ю коду", "Отладка и ревью кода"),
    needs: t("Finding the true cause and a change that is good enough to merge.", "Знайти справжню причину і зробити зміну, яку не соромно злити.", "Найти настоящую причину и сделать изменение, которое не стыдно слить."),
    tests: { frontiercode: 3, "test-writing": 2, "terminal-bench": 1, cursorbench: 1, "swe-pro": 1 },
  },
  {
    id: "design", emoji: "📐", goal: "result",
    title: t("System design and architecture", "Системний дизайн і архітектура", "Системный дизайн и архитектура"),
    needs: t("Seeing the whole system and weighing long consequences.", "Бачити всю систему і зважувати далекі наслідки.", "Видеть всю систему и взвешивать далёкие последствия."),
    tests: { frontierswe: 2, "codebase-qna": 2, critpt: 1, simplebench: 1, "code-migration": 1, mirrorcode: 1 },
    caveat: t("No public test measures architecture itself. The choice rests on long projects, porting and reasoning.", "Жоден відкритий тест не вимірює саму архітектуру. Вибір спирається на довгі проєкти, перенесення коду і мислення.", "Ни один открытый тест не измеряет саму архитектуру. Выбор опирается на долгие проекты, перенос кода и мышление."),
  },
  {
    id: "agents", emoji: "🤖", goal: "result",
    title: t("Autonomous and multi-agent systems", "Автономні агенти і мультиагентні системи", "Автономные агенты и мультиагентные системы"),
    needs: t("Keeping the goal for hours, choosing tools, recovering from mistakes.", "Годинами тримати мету, вибирати інструменти, виправлятися після помилок.", "Часами держать цель, выбирать инструменты, исправляться после ошибок."),
    tests: { "arena-agent": 3, "apex-agents": 2, "remote-labor": 2, "mcp-atlas": 2, "tau-banking": 1, "post-train": 1 },
  },
  {
    id: "computer", emoji: "🖥️", goal: "result",
    title: t("Terminal, browser and computer", "Термінал, браузер і комп'ютер", "Терминал, браузер и компьютер"),
    needs: t("Seeing the screen correctly and acting without a person beside.", "Правильно бачити екран і діяти без людини поруч.", "Правильно видеть экран и действовать без человека рядом."),
    tests: { "terminal-bench": 2, "browser-use": 2, "cua-work": 2, osworld: 1 },
    caveat: t("Google's models are missing in the browser test, so their place rests on two others.", "Моделей Google немає в браузерному тесті, тож їхнє місце спирається на два інші.", "Моделей Google нет в браузерном тесте, поэтому их место опирается на два других."),
  },
  {
    id: "research", emoji: "🔬", goal: "result",
    title: t("Deep research and analysis", "Глибокі дослідження й аналітика", "Глубокие исследования и аналитика"),
    needs: t("Knowing facts, not inventing them, and reading thick documents.", "Знати факти, не вигадувати їх і читати товсті документи.", "Знать факты, не выдумывать их и читать толстые документы."),
    tests: { omniscience: 2, "gdp-pdf": 2, "apex-agents": 1, critpt: 1, simpleqa: 1, "arena-document": 1, hle: 1 },
  },
  {
    id: "value", emoji: "⚖️", goal: "value",
    title: t("The best result for the money", "Найкраще співвідношення ціни та результату", "Лучшее соотношение цены и результата"),
    needs: t("Nearly the best result at a fraction of the price.", "Майже найкращий результат за малу частку ціни.", "Почти лучший результат за малую долю цены."),
    tests: { "vals-index": 2, "terminal-bench": 2, cursorbench: 1, frontiercode: 1, "arena-agent": 1 },
  },
];

/** Tests that publish the price of a task. They tell what a model really costs. */
export const COSTED = ["terminal-bench", "vals-index", "cursorbench", "frontiercode", "vibe-code", "arena-agent"];
