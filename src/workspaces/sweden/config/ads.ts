import type { L10n } from "@/lib/types";

const t = (en: string, uk: string, ru: string): L10n => ({ en, uk, ru });

export const AREAS = ["stockholm", "sweden"] as const;
export type Area = (typeof AREAS)[number];
export const isArea = (value: string | null): value is Area => AREAS.includes(value as Area);

/** Names of the Swedish Public Employment Service for "Data/IT" and for Stockholm county. */
export const IT_FIELD = "apaJ_2ja_LuF";
export const STOCKHOLM_COUNTY = "CifL_Rzy_Mku";

/** IT occupations: `ssyk` is the number in the pay statistics, `group` the name in the job ads, `outlook` the name in the official forecast. */
export const ROLES = [
  { ssyk: "2512", outlook: "Mjukvaru- och systemutvecklare", group: "DJh5_yyF_hEM", title: t("Software developers", "Розробники ПЗ", "Разработчики ПО") },
  { ssyk: "2511", outlook: "Systemanalytiker och IT-arkitekter", group: "UXKZ_3zZ_ipB", title: t("IT architects and analysts", "ІТ-архітектори та аналітики", "ИТ-архитекторы и аналитики") },
  { ssyk: "2516", outlook: "IT-säkerhetsspecialister", group: "BAeH_eg8_T2d", title: t("IT security", "ІТ-безпека", "ИТ-безопасность") },
  { ssyk: "2515", outlook: "Systemförvaltare", group: "cBBa_ngH_fCx", title: t("System management", "Супровід систем", "Сопровождение систем") },
  { ssyk: "3511", outlook: "Drifttekniker inom IT", group: "13md_uyV_BNG", title: t("IT operations", "ІТ-експлуатація", "ИТ-эксплуатация") },
  { ssyk: "3512", outlook: "Supporttekniker inom IT", group: "hmaC_cfi_UKg", title: t("IT support", "ІТ-підтримка", "ИТ-поддержка") },
  { ssyk: "3513", outlook: "Systemadministratörer", group: "MYAz_x9m_2LJ", title: t("System administrators", "Системні адміністратори", "Системные администраторы") },
  { ssyk: "2514", outlook: "Systemtestare och testledare", group: "D9SL_mtn_vGM", title: t("Testers", "Тестувальники", "Тестировщики") },
  { ssyk: "3514", outlook: "Nätverks- och systemtekniker", group: "VCpu_5EN_bBt", title: t("Network technicians", "Мережеві техніки", "Сетевые техники") },
  { ssyk: "2519", outlook: null, group: "UxT1_tPF_Kbg", title: t("Other IT specialists", "Інші ІТ-фахівці", "Другие ИТ-специалисты") },
] as const;
export type RoleId = (typeof ROLES)[number]["ssyk"];
export const roleById = (id: string | null) => ROLES.find((r) => r.ssyk === id);

/** Technologies counted in the text of the ads. A name that is also an ordinary word, such as Go or R, cannot be counted this way. */
export const SKILLS = [
  "Python", "Java", "C#", ".NET", "C++", "JavaScript", "TypeScript", "React", "Angular", "Node.js", "SQL", "Azure", "AWS", "Kubernetes", "Docker", "Terraform", "Linux", "SAP", "Power BI", "ServiceNow", "Cisco", "PowerShell",
] as const;
export type Skill = (typeof SKILLS)[number];
export const isSkill = (value: string | null): value is Skill => SKILLS.includes(value as Skill);

/** What AI means in the ads. Any of the phrases counts. */
export const AI_TOPICS: { id: string; phrases: string[]; title: L10n }[] = [
  { id: "ml", phrases: ['"machine learning"', "maskininlärning"], title: t("Machine learning", "Машинне навчання", "Машинное обучение") },
  { id: "assistants", phrases: ["copilot", "Claude", "ChatGPT"], title: t("Copilot, Claude, ChatGPT", "Copilot, Claude, ChatGPT", "Copilot, Claude, ChatGPT") },
  { id: "genai", phrases: ['"generativ AI"', '"generative AI"', "GenAI"], title: t("Generative AI", "Генеративний ШІ", "Генеративный ИИ") },
  { id: "agents", phrases: ["agentic", '"AI agents"', '"AI-agenter"', '"AI agent"'], title: t("AI agents", "ШІ-агенти", "ИИ-агенты") },
  { id: "llm", phrases: ["LLM", "språkmodeller", '"language models"'], title: t("Language models (LLM)", "Мовні моделі (LLM)", "Языковые модели (LLM)") },
  { id: "mlops", phrases: ["MLOps"], title: t("MLOps", "MLOps", "MLOps") },
  { id: "rag", phrases: ["RAG"], title: t("RAG", "RAG", "RAG") },
];

/** Properties of an ad that can be counted, and used to narrow the list of ads. */
export const TRAITS = ["english", "ai", "senior", "junior", "remote", "noExperience", "clearance"] as const;
export type Trait = (typeof TRAITS)[number];
export const isTrait = (value: string | null): value is Trait => TRAITS.includes(value as Trait);

const c = (id: string, code: string, title: L10n) => ({ id, code, title });
/** Groups of companies in the survey on AI use, 10 employees or more. The first two are the headline. */
export const AI_GROUPS = [
  c("stockholm", "SE11", t("Stockholm", "Стокгольм", "Стокгольм")),
  c("all", "Tot250", t("All of Sweden", "Уся Швеція", "Вся Швеция")),
  c("large", "250-", t("250 employees or more", "Від 250 працівників", "От 250 сотрудников")),
  c("it", "K62+63", t("IT companies", "ІТ-компанії", "ИТ-компании")),
  c("services", "N", t("Consulting, engineering", "Консалтинг, інженерія", "Консалтинг, инженерия")),
  c("finance", "L", t("Banks and insurance", "Банки та страхування", "Банки и страхование")),
  c("trade", "G", t("Trade", "Торгівля", "Торговля")),
  c("industry", "C", t("Manufacturing", "Промисловість", "Промышленность")),
  c("construction", "F", t("Construction", "Будівництво", "Строительство")),
  c("transport", "H", t("Transport", "Транспорт", "Транспорт")),
];
