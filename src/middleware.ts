import { NextResponse, type NextRequest } from "next/server";
import { LANG_COOKIE, pickLang, visiblePath } from "@/lib/lang";
import { cookieOf, isOpen, isSecure, isSession, sessionCookie } from "@/lib/session";
import { HOME } from "@/workspaces/registry";

const NO_STORE = { "Cache-Control": "no-store" };

/** The login itself, and the daily jobs, which check their own secret. */
const isPublic = (path: string) => path === "/api/session" || path.startsWith("/api/cron/");

/**
 * First the door: without a session a page leads to the login and data is refused. The login
 * always opens the first page, whatever was asked for.
 *
 * Then the language. Every page is built once per language and its address has no language in it:
 * this picks the right copy, so a page arrives in the reader's language at once. An address that
 * does start with a language opens that language and makes it the choice.
 */
export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (isPublic(pathname)) return NextResponse.next();

  const path = visiblePath(pathname);
  const secure = isSecure(req.nextUrl);
  const token = req.cookies.get(sessionCookie(secure))?.value;
  const session = await isSession(token);
  const inside = isOpen() || session;
  if (path === "/login") {
    if (inside) return NextResponse.redirect(new URL(HOME, req.url), { status: 307, headers: NO_STORE });
  } else if (!inside) {
    if (pathname.startsWith("/api/") || pathname.startsWith("/_next/")) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
    return NextResponse.redirect(new URL("/login", req.url), { status: 307, headers: NO_STORE });
  }

  if (pathname.startsWith("/api/") || pathname.startsWith("/_next/")) return NextResponse.next();
  const named = path !== pathname;
  const url = req.nextUrl.clone();
  url.pathname = `/${pickLang(req.cookies.get(LANG_COOKIE)?.value)}${pathname}`;
  const res = named ? NextResponse.next() : NextResponse.rewrite(url);
  if (named) res.cookies.set(LANG_COOKIE, pathname.split("/")[1], { path: "/", maxAge: 31_536_000, sameSite: "lax" });
  if (session && req.headers.get("sec-fetch-dest") === "document") res.cookies.set(cookieOf(token!, secure));
  return res;
}

/** Everything, except the files of the program and the pictures that say nothing about its content. */
export const config = { matcher: ["/((?!_next/static/|logos/[a-z0-9]+\\.svg$|icon\\.svg$|apple-icon$|preview\\.jpg$|manifest\\.webmanifest$|robots\\.txt$|favicon\\.ico$).*)"] };
