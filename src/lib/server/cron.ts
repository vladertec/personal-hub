import "server-only";
import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

function isPlatformCall(header: string | null, secret: string): boolean {
  const given = Buffer.from(header ?? "");
  const wanted = Buffer.from(`Bearer ${secret}`);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}

/** A deployment runs the scheduled routes only for the platform's own call. On a developer's machine they are open. */
export function refusal(req: NextRequest): NextResponse | null {
  const secret = process.env.CRON_SECRET;
  if (secret ? isPlatformCall(req.headers.get("authorization"), secret) : !process.env.VERCEL) return null;
  return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
}
