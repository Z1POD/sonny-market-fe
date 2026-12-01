// src/features/auth/components/LoginCard.tsx
//
// Sign-in screen, in the splash design.
//  · Inside Telegram: shows progress while `useTelegramAutoLogin` completes the exchange.
//  · In a browser: registered users sign in with a one-time code sent to their Telegram.

"use client";
import { useEffect, useRef } from "react";
import { Link } from "@tanstack/react-router";
import { Loader2 } from "lucide-react";
import { getMiniAppUrl } from "../lib/miniapp";
import { useTelegramAutoLogin } from "../hooks/useTelegramAutoLogin";
import { formatClock, useOtpLogin } from "../hooks/useOtpLogin";
import { ghostClass, pillClass, SplashLayout } from "./SplashLayout";

const inputClass =
  "h-14 w-full rounded-2xl border border-border bg-background px-5 text-center text-base font-normal text-foreground outline-none transition-all duration-300 ease-[var(--ease-silk)] placeholder:text-muted-foreground focus:border-primary/50 focus:ring-4 focus:ring-primary/15 disabled:opacity-50";

export function LoginCard({ redirectTo = "/marketplace" }: { redirectTo?: string }) {
  const { tgLoading } = useTelegramAutoLogin({ redirectTo });
  const otp = useOtpLogin(redirectTo);
  const miniAppUrl = getMiniAppUrl();
  const otpInputRef = useRef<HTMLInputElement>(null);

  // Auto-submit as soon as the last digit is entered (verify clears the code on failure, so it can't loop).
  const codeFull = otp.step === "code" && otp.code.length === (otp.codeLength || 6);
  const { busy, expired, verify } = otp;
  useEffect(() => {
    if (codeFull && !busy && !expired) void verify();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codeFull, otp.code]);

  if (tgLoading) {
    return (
      <SplashLayout
        title="Signing you in"
        subtitle="Hold on while we confirm your Telegram account."
        ariaLabel="Signing in"
        progress={{ stage: 1, running: true }}
      >
        <button type="button" disabled aria-busy className={pillClass}>
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          <span aria-live="polite">Signing you in…</span>
        </button>
      </SplashLayout>
    );
  }

  if (otp.step === "code") {
    const length = otp.codeLength || 6;
    const digits = otp.code.slice(0, length).split("");
    const activeIndex = Math.min(digits.length, length - 1);
    const canVerify = otp.code.length === length && !otp.busy && !otp.expired;

    return (
      <SplashLayout
        title="Check your Telegram"
        // Verbatim from the API: identical for existing and unknown usernames.
        subtitle={otp.serverMessage || "If this account exists, an OTP has been sent."}
        ariaLabel="Enter your code"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void otp.verify();
          }}
          className="space-y-3"
        >
          <div
            onClick={() => otpInputRef.current?.focus()}
            className="relative mx-auto flex h-14 w-full max-w-[20rem] cursor-text items-center justify-center gap-2.5 px-2"
          >
            {Array.from({ length }).map((_, idx) => {
              const char = digits[idx] ?? "";
              const isCurrent = !otp.busy && !otp.expired && idx === activeIndex;
              return (
                <div
                  key={idx}
                  className={`flex h-11 w-9 flex-col items-center justify-between pt-1 transition-colors ${
                    otp.busy || otp.expired ? "opacity-50" : ""
                  }`}
                >
                  <span className="tabular text-2xl font-medium leading-none text-foreground">
                    {char}
                  </span>
                  <span
                    aria-hidden
                    className={`h-[2px] w-full rounded-full transition-all ${
                      isCurrent
                        ? "h-[2.5px] bg-primary"
                        : char
                          ? "bg-primary/60"
                          : "bg-border"
                    }`}
                  />
                </div>
              );
            })}

            <input
              ref={otpInputRef}
              value={otp.code}
              onChange={(e) => {
                const cleaned = e.target.value.replace(/\D/g, "").slice(0, length);
                otp.setCode(cleaned);
              }}
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              maxLength={length}
              aria-label={`${length}-digit code`}
              disabled={otp.busy || otp.expired}
              autoFocus
              className="absolute inset-0 h-full w-full cursor-text opacity-0 disabled:cursor-not-allowed"
            />
          </div>

          <p className="text-xs text-muted-foreground" aria-live="off">
            {otp.expired ? "Code expired" : `Code expires in ${formatClock(otp.secondsLeft)}`}
          </p>

          {otp.error && (
            <p role="alert" className="mx-auto max-w-[20rem] text-sm text-destructive">
              {otp.error}
            </p>
          )}

          <button type="submit" disabled={!canVerify} className={`${pillClass} ${!canVerify ? "opacity-40" : ""}`}>
            {otp.busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {otp.busy ? "Verifying…" : "Verify"}
          </button>
        </form>

        <button
          type="button"
          onClick={() => void otp.requestCode()}
          disabled={otp.busy || otp.rateLimited}
          className={`${ghostClass} disabled:opacity-40`}
        >
          {otp.rateLimited ? `Too many requests — try again in ${formatClock(otp.lockSeconds)}` : "Resend code"}
        </button>
        <button type="button" onClick={otp.changeUsername} className={ghostClass.replace("mt-2", "mt-0")}>
          Use a different username
        </button>
      </SplashLayout>
    );
  }

  const canSend = otp.username.trim().length > 0 && !otp.busy && !otp.rateLimited;
  return (
    <SplashLayout
      title="Sign in to continue"
      subtitle="Enter your Telegram username and we'll send you a one-time code."
      ariaLabel="Sign in"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void otp.requestCode();
        }}
        className="space-y-3"
      >
        <input
          value={otp.username}
          onChange={(e) => otp.setUsername(e.target.value)}
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="Username"
          aria-label="Username"
          disabled={otp.busy}
          className={inputClass}
        />

        {otp.error && (
          <p role="alert" className="mx-auto max-w-[20rem] text-sm text-destructive">
            {otp.error}
          </p>
        )}
        {otp.rateLimited && (
          <p className="text-xs text-muted-foreground">You can try again in {formatClock(otp.lockSeconds)}.</p>
        )}

        <button type="submit" disabled={!canSend} className={`${pillClass} ${!canSend ? "opacity-40" : ""}`}>
          {otp.busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {otp.busy ? "Sending code…" : "Send code"}
        </button>
      </form>

      <p className="mx-auto mt-3 max-w-[20rem] text-xs leading-snug text-muted-foreground">
        Only registered accounts can sign in here. New to M I M O? Open the app in Telegram first.
      </p>

      {miniAppUrl && (
        <a href={miniAppUrl} target="_blank" rel="noopener noreferrer" className={ghostClass}>
          Open in Telegram instead
        </a>
      )}
      <Link to="/marketplace" className={ghostClass.replace("mt-2", miniAppUrl ? "mt-0" : "mt-2")}>
        Continue browsing
      </Link>
    </SplashLayout>
  );
}