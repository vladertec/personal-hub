import { NextResponse, type NextRequest } from "next/server";
import { LANG_COOKIE, pickLang, visiblePath } from "@/lib/lang";

/**
 * Every page is built once per language. The address has no language in it: this
 * picks the right copy, so a page arrives in the reader's language at once.
 *
 * An address that does start with a language opens that language and makes it the choice.
 */
export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (visiblePath(pathname) !== pathname) {
    const res = NextResponse.next();
    res.cookies.set(LANG_COOKIE, pathname.split("/")[1], { path: "/", maxAge: 31_536_000, sameSite: "lax" });
    return res;
  }
  const url = req.nextUrl.clone();
  url.pathname = `/${pickLang(req.cookies.get(LANG_COOKIE)?.value, req.headers.get("accept-language"))}${pathname}`;
  return NextResponse.rewrite(url);
}

/** Pages only: no API, no build files, nothing with a file extension, no generated pictures. */
export const config = { matcher: ["/((?!api/|_next/|apple-icon|icon|opengraph-image|.*\\.).*)"] };
