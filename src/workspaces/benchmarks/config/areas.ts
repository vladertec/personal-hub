import type { L10n } from "@/lib/types";

const t = (en: string, uk: string, ru: string): L10n => ({ en, uk, ru });

/** What a model is judged on. The order is the order of the tabs and of the axes. */
export const AREAS = [
  { id: "software", emoji: "🧑‍💻", title: t("Software", "Розробка", "Разработка"), long: t("Software engineering", "Програмна інженерія", "Программная инженерия"), about: t("Writing, repairing and moving real code.", "Написання, виправлення і перенесення справжнього коду.", "Написание, исправление и перенос настоящего кода.") },
  { id: "agents", emoji: "🤖", title: t("Agents", "Агенти", "Агенты"), long: t("Agentic engineering", "Агентна робота", "Агентная работа"), about: t("Long tasks of many steps, with tools and without a person beside.", "Довгі завдання з багатьох кроків, з інструментами і без людини поруч.", "Долгие задачи из многих шагов, с инструментами и без человека рядом.") },
  { id: "harness", emoji: "🧰", title: t("Harness", "Обв'язка", "Обвязка"), long: t("Harness engineering", "Обв'язка агента", "Обвязка агента"), about: t("How much depends on the program around the model: its tools, skills and context.", "Скільки залежить від програми навколо моделі: її інструментів, навичок і контексту.", "Сколько зависит от программы вокруг модели: её инструментов, навыков и контекста.") },
  { id: "computer", emoji: "🖥️", title: t("Computer use", "Комп'ютер", "Компьютер"), long: t("Computer and browser use", "Робота за комп'ютером і в браузері", "Работа за компьютером и в браузере"), about: t("Working with a screen, a mouse and websites the way a person does.", "Робота з екраном, мишею і сайтами так, як це робить людина.", "Работа с экраном, мышью и сайтами так, как это делает человек.") },
  { id: "reasoning", emoji: "🧠", title: t("Reasoning", "Мислення", "Мышление"), long: t("Reasoning and intelligence", "Мислення й інтелект", "Мышление и интеллект"), about: t("Hard questions in science, mathematics and logic.", "Важкі питання з науки, математики й логіки.", "Трудные вопросы по науке, математике и логике.") },
  { id: "knowledge", emoji: "📚", title: t("Knowledge", "Знання", "Знания"), long: t("Long context and knowledge", "Довгий контекст і знання", "Длинный контекст и знания"), about: t("Large documents and codebases, and facts without inventions.", "Великі документи й кодові бази та факти без вигадок.", "Большие документы и кодовые базы и факты без выдумок.") },
  { id: "multimodal", emoji: "👁️", title: t("Vision", "Зір і звук", "Зрение и звук"), long: t("Images, documents, video and audio", "Зображення, документи, відео й аудіо", "Изображения, документы, видео и аудио"), about: t("What a model understands besides text.", "Що модель розуміє, крім тексту.", "Что модель понимает, кроме текста.") },
  { id: "efficiency", emoji: "⚡", title: t("Cost and speed", "Ціна і швидкість", "Цена и скорость"), long: t("Efficiency and cost", "Ефективність і вартість", "Эффективность и стоимость"), about: t("What a finished task costs and how long it takes.", "Скільки коштує виконане завдання і скільки воно триває.", "Сколько стоит выполненная задача и сколько она длится.") },
] as const satisfies readonly { id: string; emoji: string; title: L10n; long: L10n; about: L10n }[];

export type AreaId = (typeof AREAS)[number]["id"];
export const area = (id: AreaId) => AREAS.find((a) => a.id === id)!;
export const isArea = (id: string | null | undefined): id is AreaId => AREAS.some((a) => a.id === id);
