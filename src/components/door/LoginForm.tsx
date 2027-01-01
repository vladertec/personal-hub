"use client";

import { Eye, EyeOff, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { cameIn, forgetFigures, watchLogin } from "@/lib/door";
import { useT } from "@/lib/settings";

type Problem = "wrong" | "wait" | "busy" | "unset" | "foreign" | "offline";
const KNOWN: Problem[] = ["wrong", "wait", "busy", "unset", "foreign"];

/**
 * One field. The form also works before its script has loaded: then the server answers with a page.
 * The password is never kept: it leaves the field only in the request itself.
 */
export function LoginForm() {
  const { t } = useT();
  const field = useRef<HTMLInputElement>(null);
  const [shown, setShown] = useState(false);
  const [sending, setSending] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [wait, setWait] = useState(0);
  const [forgets, setForgets] = useState(false);

  // An answer that was still on its way when the reader left may have been stored after the clean-up.
  useEffect(() => void forgetFigures(), []);
  useEffect(watchLogin, []);

  // Safari and Firefox refuse a private tab its own files. Such a tab also loses the login when it
  // closes, and nothing on this side can change that, so the page says why it asks again.
  useEffect(() => {
    navigator.storage?.getDirectory?.().catch((e: Error) => setForgets(e.name === "UnknownError" || e.name === "SecurityError"));
  }, []);

  useEffect(() => {
    const told = new URLSearchParams(window.location.search).get("problem") as Problem | null;
    if (told && KNOWN.includes(told)) setProblem(told);
    // A phone would cover half of the page with its keyboard before the reader has seen it.
    if (window.matchMedia("(hover: hover)").matches) field.current?.focus();
  }, []);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const enter = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const password = field.current?.value ?? "";
    if (!password || sending || wait > 0) return;
    setSending(true);
    setProblem(null);
    try {
      const res = await fetch("/api/session", { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify({ password }) });
      if (res.ok) {
        cameIn();
        return;
      }
      const body = (await res.json().catch(() => null)) as { problem?: Problem; seconds?: number } | null;
      // The firewall in front of the hub refuses too many tries without a word of its own.
      setProblem(body?.problem ?? (res.status === 429 || res.status === 403 ? "wait" : "busy"));
      setWait(body?.seconds ?? 0);
    } catch {
      setProblem("offline");
    }
    setSending(false);
    field.current?.select();
  };

  const time = wait >= 60 ? t("door.minutes", { n: Math.ceil(wait / 60) }) : t("door.seconds", { n: wait });
  const message = !problem ? null : wait > 0 ? t("door.waitFor", { time }) : t(`door.${problem}`);

  return (
    <form method="post" action="/api/session" onSubmit={(e) => void enter(e)} className="mt-7">
      {/* A password manager files the password under a name. */}
      <input type="text" name="username" autoComplete="username" defaultValue="Personal Hub" readOnly hidden />
      <label htmlFor="password" className="mb-1.5 block text-[13px] text-muted">{t("door.password")}</label>
      <div className="relative">
        <input
          ref={field}
          id="password"
          name="password"
          type={shown ? "text" : "password"}
          autoComplete="current-password"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
          maxLength={200}
          enterKeyHint="go"
          aria-invalid={problem === "wrong"}
          aria-describedby="door-message"
          className="h-12 w-full rounded-xl border border-border bg-bg pl-3.5 pr-12 text-base transition-colors duration-150 [outline-color:var(--tone)]! focus:border-transparent"
        />
        <button type="button" onClick={() => setShown(!shown)} aria-label={t(shown ? "door.hide" : "door.show")} aria-pressed={shown} className="absolute inset-y-0 right-0 grid w-12 place-items-center rounded-xl text-faint transition-colors hover:text-text">
          {shown ? <EyeOff size={18} aria-hidden /> : <Eye size={18} aria-hidden />}
        </button>
      </div>
      <p id="door-message" role="alert" className="min-h-6 pt-1.5 text-[13px] leading-snug text-down">{message}</p>
      <button type="submit" disabled={sending || wait > 0} className="mt-1 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[var(--tone)] text-base font-semibold text-black transition-[filter,opacity] duration-150 hover:brightness-110 disabled:opacity-60 [html.light_&]:text-white">
        {sending && <LoaderCircle size={18} aria-hidden className="motion-safe:animate-spin" />}
        {t(sending ? "door.checking" : "door.enter")}
      </button>
      {forgets && <p className="absolute inset-x-0 top-full mt-3 rounded-xl bg-bg/85 px-4 py-2 text-center text-[13px] leading-snug text-muted">{t("door.private")}</p>}
    </form>
  );
}
