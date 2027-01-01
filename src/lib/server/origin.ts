import "server-only";
import type { NextRequest } from "next/server";

/** True for a request that a page of the hub itself has sent. Another site cannot log a visitor in or out. */
export function isOwnPage(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  try {
    return !!origin && new URL(origin).host === (req.headers.get("x-forwarded-host") ?? req.headers.get("host"));
  } catch {
    // "null" and other odd values are no address of the hub.
    return false;
  }
}
