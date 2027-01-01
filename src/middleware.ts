import { NextResponse, type NextRequest } from "next/server";
import { LANG_COOKIE, pickLang, visiblePath } from "@/lib/lang";
import { nextPath } from "@/lib/nextPath";
import { isOpen, isSecure, isSession, sessionCookie } from "@/lib/session";

const NO_STORE = { "Cache-Control": "no-store" };

/** The login itself, and the daily jobs, which check their own secret. */
const isPublic = (path: string) => path === "/api/session" || path.startsWith("/api/cron/");

/**
 * First the door: without a session a page leads to the login and data is refused.
 *
 * Then the language. Every page is built once per language and its address has no language in it:
 * this picks the right copy, so a page arrives in the reader's language at once. An address that
 * does start with a language opens that language and makes it the choice.
 */
export async function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (isPublic(pathname)) return NextResponse.next();

  const path = visiblePath(pathname);
  const inside = isOpen() || (await isSession(req.cookies.get(sessionCookie(isSecure(req.nextUrl)))?.value));
  if (path === "/login") {
    if (inside) return NextResponse.redirect(new URL(nextPath(req.nextUrl.searchParams.get("next")), req.url), { status: 307, headers: NO_STORE });
  } else if (!inside) {
    if (pathname.startsWith("/api/") || pathname.startsWith("/_next/")) return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE });
    const door = new URL("/login", req.url);
    const wanted = nextPath(path + search);
    if (wanted !== "/") door.searchParams.set("next", wanted);
    return NextResponse.redirect(door, { status: 307, headers: NO_STORE });
  }

  if (pathname.startsWith("/api/") || pathname.startsWith("/_next/")) return NextResponse.next();
  if (path !== pathname) {
    const res = NextResponse.next();
    res.cookies.set(LANG_COOKIE, pathname.split("/")[1], { path: "/", maxAge: 31_536_000, sameSite: "lax" });
    return res;
  }
  const url = req.nextUrl.clone();
  url.pathname = `/${pickLang(req.cookies.get(LANG_COOKIE)?.value)}${pathname}`;
  return NextResponse.rewrite(url);
}

/** Everything, except the files of the program and the pictures that say nothing about its content. */
export const config = { matcher: ["/((?!_next/static/|logos/[a-z0-9]+\\.svg$|icon\\.svg$|apple-icon$|preview\\.jpg$|manifest\\.webmanifest$|robots\\.txt$|favicon\\.ico$).*)"] };
