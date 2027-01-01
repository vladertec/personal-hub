export const COMPANIES = [
  { id: "openai", name: "OpenAI", brand: "GPT" },
  { id: "anthropic", name: "Anthropic", brand: "Claude" },
  { id: "google", name: "Google", brand: "Gemini" },
] as const;

export type CompanyId = (typeof COMPANIES)[number]["id"];

export const COMPANY_IDS = COMPANIES.map((c) => c.id);
export const company = (id: CompanyId) => COMPANIES.find((c) => c.id === id)!;
export const isCompany = (id: string | null | undefined): id is CompanyId => COMPANIES.some((c) => c.id === id);

/** The colour of a company, one per theme, set in globals.css. */
export const companyVar = (id: CompanyId) => `var(--${id})`;
