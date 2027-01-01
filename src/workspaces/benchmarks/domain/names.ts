import type { CompanyId } from "../config/companies";
import type { Effort } from "./types";

/*
 * Every source writes the same model in its own way:
 *   claude-opus-5-6_max · Claude Opus 5.6 (Max) · Opus 5.6 (Claude Code) xHigh* · anthropic/claude-opus-5-6
 * All of them become the id "claude-opus-5.6", the effort and the harness.
 */

export interface Identity {
  id: string;
  company: CompanyId;
  effort?: Effort;
  harness?: string;
}

const EFFORT = /\b(none|minimal|low|medium|high|xhigh|max)\b/;
/** What makes a different product, not a setting of the same model. */
const OTHER = /cyber|healthcare|decisions|instant|robotics|gemma|image|live|tts|audio|embedding|oss|search|transcribe|deep-research|deep-think|banana|omni|lyria|chat|customtools|computer-use|alpha|mathematician|realtime|translate|web-?app|strudel|gpt-(?:j|neo)|vision$|instruct|latest|free|batch|fast$/;

const HARNESSES: [RegExp, string][] = [
  [/claude[ _-]?code/i, "Claude Code"],
  [/codex([ _-]?cli)?/i, "Codex"],
  [/gemini[ _-]?cli/i, "Gemini CLI"],
  [/antigravity/i, "Antigravity"],
  [/mini-?swe(-agent)?/i, "mini-swe-agent"],
  [/open-?hands/i, "OpenHands"],
  [/open-?code/i, "OpenCode"],
  [/devin/i, "Devin CLI"],
  [/copilot/i, "GitHub Copilot"],
  [/proximus/i, "Proximus"],
  [/^pi$/i, "Pi"],
];

/** One spelling per agent program. */
export function harnessName(raw: string | null | undefined): string | undefined {
  const text = raw?.trim();
  if (!text) return undefined;
  return HARNESSES.find(([pattern]) => pattern.test(text))?.[1] ?? text;
}

export function effortOf(raw: string | null | undefined): Effort | undefined {
  return raw?.toLowerCase().replace(/x[ -]high|extra[ -]high/, "xhigh").match(EFFORT)?.[1] as Effort | undefined;
}

export function identify(raw: string): Identity | null {
  let text = raw.trim().toLowerCase().replace(/[*†]/g, "").replace(/^(openai|anthropic|google)\//, "");
  // "promax" is a paid mode that runs a model many times. It is not the model itself.
  if (/_pro(max|high|xhigh|unknown)/.test(text)) return null;

  let effort: Effort | undefined;
  let harness: string | undefined;
  const note = (part: string) => {
    const found = effortOf(part);
    if (found) effort ??= found;
    else if (/code|codex|cli|agent|swe|hands|atlas/.test(part)) harness ??= harnessName(part);
  };
  text = text.replace(/\(([^)]*)\)/g, (_, inside: string) => {
    note(inside);
    return " ";
  });
  const [name, ...suffix] = text.split("_");
  suffix.forEach(note);

  let id = name.trim().replace(/x high/g, "xhigh").replace(/[\s,]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
  id = id.replace(/-(\d{8}|\d{4}-\d{2}-\d{2}|preview-\d{2}-\d{2}(-\d{4})?|preview-\d{2}-\d{4})(?=-|$)/g, "").replace(/-(preview|fallback|pre-release|thinking|adaptive|early)(?=-|$)/g, "");
  if (!/codex-max$/.test(id)) {
    const tail = id.match(/-(none|minimal|low|medium|high|xhigh|max)$/);
    if (tail) {
      effort ??= tail[1] as Effort;
      id = id.slice(0, tail.index);
    }
  }
  id = id.replace(/-thinking$/, "");
  // Early copies of a Gemini model: gemini-2.0-flash-001, gemini-2.5-pro-exp-03-25.
  if (id.startsWith("gemini-")) id = id.replace(/-(00\d|exp|experimental|\d{2}-\d{2})(-.*)?$/, "");

  if (/^(opus|sonnet|haiku|fable|mythos)-/.test(id)) id = `claude-${id}`;
  // 5-6 is version 5.6. The first number of claude-3-7-sonnet belongs to the version as well.
  id = id.replace(/^(claude(?:-[a-z]+)?)-(\d)-(\d{1,2})(?=-|$)/, "$1-$2.$3").replace(/^gpt-(\d)-(\d)(?=-|$)/, "gpt-$1.$2").replace(/^gemini-(\d)-(\d)(?=-|$)/, "gemini-$1.$2");
  // "Claude 4.5 Opus" and "Claude Opus 4.5" are one model. Up to version 3.7 the number stood first.
  id = id.replace(/^claude-([4-9](?:\.\d)?)-(opus|sonnet|haiku)$/, "claude-$2-$1");

  const company: CompanyId | null = /^(gpt-|o[134](-|$)|chatgpt)/.test(id) ? "openai" : id.startsWith("claude-") ? "anthropic" : id.startsWith("gemini-") ? "google" : null;
  if (!company || OTHER.test(id)) return null;
  return { id, company, effort, harness };
}

const BRANDS: Record<CompanyId, RegExp> = { openai: /^GPT[- ]/i, anthropic: /^Claude /i, google: /^Gemini /i };

/** "Claude Opus 5.6" is version 5.6 of the line Opus. */
export function parts(name: string, company: CompanyId): { short: string; line: string; version: number | null } {
  const short = name.replace(BRANDS[company], "");
  const number = short.match(/\b\d+(\.\d+)?\b/)?.[0];
  const line = short.replace(/\b\d+(\.\d+)?o?\b/, "").replace(/preview/i, "").replace(/[\s-]+/g, " ").trim();
  const brand = { openai: "GPT", anthropic: "Claude", google: "Gemini" }[company];
  // "4 Neon" or "GPT" alone say little without the brand.
  return { short: company === "openai" || /^\d/.test(short) ? name : short, line: line || brand, version: number ? Number(number) : null };
}
