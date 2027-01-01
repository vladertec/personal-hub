import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { isOpen, isSecure, isSession, sessionCookie } from "@/lib/session";

/**
 * The second lock. The middleware has already refused everybody without a session. Every route
 * that gives data asks again, so that a hole in one of the two does not open the hub.
 */
export async function locked(req: NextRequest): Promise<NextResponse | null> {
  if (isOpen() || (await isSession(req.cookies.get(sessionCookie(isSecure(req.nextUrl)))?.value))) return null;
  return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: { "Cache-Control": "no-store" } });
}
