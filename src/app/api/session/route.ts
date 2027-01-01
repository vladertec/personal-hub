import { NextResponse, type NextRequest } from "next/server";
import { forgetAttempts, pauseOf, returnAttempt, takeAttempt, visitorOf } from "@/lib/server/attempts";
import { isOwnPage } from "@/lib/server/origin";
import { Busy, isPassword } from "@/lib/server/password";
import { createSession, isConfigured, isSecure, SESSION_DAYS, sessionCookie } from "@/lib/session";

export const maxDuration = 10;
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "no-store" };
const MOST = 2_000;

/** What the page says: a wrong password, a pause after too many of them, a busy server or a hub without a password. */
type Problem = "wrong" | "wait" | "busy" | "unset" | "foreign";
const STATUS: Record<Problem, number> = { wrong: 401, wait: 429, busy: 503, unset: 503, foreign: 403 };

/** The page asks for JSON. Without its script the plain form gets a page back. */
function answer(req: NextRequest, problem: Problem | null, waitMs = 0): NextResponse {
  const seconds = Math.ceil(waitMs / 1000);
  if (!req.headers.get("accept")?.includes("application/json")) {
    const res = new NextResponse(null, { status: 303, headers: { ...NO_STORE, Location: problem ? `/login?problem=${problem}` : "/" } });
    return res;
  }
  return NextResponse.json(problem ? { problem, seconds } : { ok: true }, { status: problem ? STATUS[problem] : 200, headers: { ...NO_STORE, ...(seconds ? { "Retry-After": String(seconds) } : {}) } });
}

async function readPassword(req: NextRequest): Promise<string> {
  if (Number(req.headers.get("content-length") ?? 0) > MOST) return "";
  const text = await req.text();
  if (text.length > MOST) return "";
  try {
    const given = req.headers.get("content-type")?.includes("json") ? (JSON.parse(text) as { password?: unknown }).password : new URLSearchParams(text).get("password");
    return typeof given === "string" ? given : "";
  } catch {
    return "";
  }
}

/** The right password opens the hub on this device for 30 days. */
export async function POST(req: NextRequest) {
  if (!isOwnPage(req)) return answer(req, "foreign");
  if (!isConfigured()) return answer(req, "unset");
  const password = await readPassword(req);
  if (!password) return answer(req, "wrong");

  const visitor = visitorOf(req.headers.get("x-forwarded-for"));
  const pause = takeAttempt(visitor);
  if (pause) return answer(req, "wait", pause);
  try {
    if (!(await isPassword(password))) return answer(req, "wrong", pauseOf(visitor));
  } catch (error) {
    returnAttempt(visitor);
    if (error instanceof Busy) return answer(req, "busy");
    throw error;
  }
  forgetAttempts(visitor);

  const secure = isSecure(req.nextUrl);
  const res = answer(req, null);
  res.cookies.set(sessionCookie(secure), await createSession(), { path: "/", httpOnly: true, secure, sameSite: "lax", maxAge: SESSION_DAYS * 86_400 });
  return res;
}

/** Ends the session on this device. */
export async function DELETE(req: NextRequest) {
  if (!isOwnPage(req)) return answer(req, "foreign");
  const secure = isSecure(req.nextUrl);
  const res = answer(req, null);
  res.cookies.set(sessionCookie(secure), "", { path: "/", httpOnly: true, secure, sameSite: "lax", maxAge: 0 });
  // The figures the browser has kept go too.
  res.headers.set("Clear-Site-Data", '"cache"');
  return res;
}
