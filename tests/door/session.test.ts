import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cookieOf, createSession, isConfigured, isOpen, isSession, SESSION_DAYS } from "@/lib/session";

const DAY = 86_400_000;
const NOW = Date.UTC(2027, 0, 1);

beforeEach(() => {
  vi.stubEnv("HUB_SESSION_SECRET", "s".repeat(43));
  vi.stubEnv("HUB_PASSWORD_HASH", "hash-of-a-test-password");
});
afterEach(() => vi.unstubAllEnvs());

describe("session", () => {
  it("lasts 30 days from the login and not a moment longer", async () => {
    const token = await createSession(NOW);
    expect(SESSION_DAYS).toBe(30);
    expect(await isSession(token, NOW)).toBe(true);
    expect(await isSession(token, NOW + 30 * DAY - 1)).toBe(true);
    expect(await isSession(token, NOW + 30 * DAY + 1)).toBe(false);
  });

  it("is sent again with what is left of the 30 days, never with more", async () => {
    const token = await createSession(NOW);
    expect(cookieOf(token, true, NOW)).toMatchObject({ name: "__Host-ph.session", value: token, httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 30 * 86_400 });
    expect(cookieOf(token, false, NOW + 10 * DAY)).toMatchObject({ name: "ph.session", maxAge: 20 * 86_400 });
    expect(cookieOf(token, true, NOW + 31 * DAY).maxAge).toBe(0);
    expect(cookieOf(token, true, NOW - DAY).maxAge).toBe(30 * 86_400);
  });

  it("does not come from the future", async () => {
    expect(await isSession(await createSession(NOW + DAY), NOW)).toBe(false);
  });

  it("refuses everything the server has not signed", async () => {
    const [issued, nonce, mark] = (await createSession(NOW)).split(".");
    const later = (NOW + 10 * DAY).toString(36);
    for (const token of [undefined, "", "a.b", "a.b.c", `${later}.${nonce}.${mark}`, `${issued}.other.${mark}`, `${issued}.${nonce}.${mark.slice(0, -2)}AA`, `${issued}.${nonce}.`, `${issued}.${nonce}`, `${issued}.${nonce}.${mark}.x`, `-1.${nonce}.${mark}`, `${issued}.${nonce}.***`, "x".repeat(5_000)]) {
      expect(await isSession(token, NOW), String(token).slice(0, 60)).toBe(false);
    }
  });

  it("ends with a new password and with a new secret", async () => {
    const token = await createSession(NOW);
    vi.stubEnv("HUB_PASSWORD_HASH", "hash-of-another-password");
    expect(await isSession(token, NOW)).toBe(false);
    vi.stubEnv("HUB_PASSWORD_HASH", "hash-of-a-test-password");
    expect(await isSession(token, NOW)).toBe(true);
    vi.stubEnv("HUB_SESSION_SECRET", "t".repeat(43));
    expect(await isSession(token, NOW)).toBe(false);
  });

  it("stays shut in production when the password or a long enough secret is missing", async () => {
    const token = await createSession(NOW);
    for (const [name, value] of [["HUB_PASSWORD_HASH", ""], ["HUB_SESSION_SECRET", ""], ["HUB_SESSION_SECRET", "short"]]) {
      vi.stubEnv(name, value);
      vi.stubEnv("NODE_ENV", "production");
      expect(isConfigured()).toBe(false);
      expect(isOpen()).toBe(false);
      expect(await isSession(token, NOW)).toBe(false);
      await expect(createSession(NOW)).rejects.toThrow();
    }
    vi.stubEnv("NODE_ENV", "development");
    expect(isOpen()).toBe(true);
  });
});
