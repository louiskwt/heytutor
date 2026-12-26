"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { authErrorMessage } from "@/lib/auth-errors";
import { loginSchema } from "@/lib/schemas";
import { safeReturnPath } from "@/lib/safe-return";
import { siteUrl } from "@/lib/site-url";
import { COPY } from "@/lib/texts";
import { createClient } from "@/utils/supabase/client";
import { BrandLockup } from "./BrandLockup";
import { Button, FieldLabel, TextInput } from "./ui";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const router = useRouter();
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const returnTo = safeReturnPath(params.get("return"));
  const reason = params.get("reason");
  const googleEnabled = process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "true";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setMessage(parsed.error.issues[0]?.message ?? "輸入無效。");
      return;
    }
    setPending(true);
    const supabase = createClient();
    if (mode === "signup") {
      const { error } = await supabase.auth.signUp({
        email: parsed.data.email,
        password: parsed.data.password,
        options: {
          emailRedirectTo: `${siteUrl()}/auth/callback?next=${encodeURIComponent(returnTo)}`,
        },
      });
      setPending(false);
      if (error) {
        setMessage(authErrorMessage(error.message));
        return;
      }
      router.push(`/check-email?return=${encodeURIComponent(returnTo)}`);
      return;
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: parsed.data.email,
      password: parsed.data.password,
    });
    setPending(false);
    if (error) {
      setMessage(authErrorMessage(error.message));
      return;
    }
    router.push(returnTo);
    router.refresh();
  }

  async function google() {
    const supabase = createClient();
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${siteUrl()}/auth/callback?next=${encodeURIComponent(returnTo)}`,
      },
    });
  }

  return (
    <div className="mx-auto w-full max-w-sm space-y-6 px-4 py-8">
      {reason && (
        <p className="rounded-lg border border-border bg-surface px-3 py-2 text-sm text-ink">
          {reason}
        </p>
      )}
      <div className="space-y-3 text-center">
        <div className="flex justify-center">
          <BrandLockup />
        </div>
        <h1 className="text-2xl font-semibold text-ink">{mode === "login" ? COPY.login : COPY.signup}</h1>
      </div>
      {googleEnabled && (
        <>
          <Button type="button" variant="secondary" className="w-full" onClick={google}>
            {COPY.google}
          </Button>
          <div className="flex items-center gap-3 text-xs text-ink-muted">
            <span className="h-px flex-1 bg-border" />
            {COPY.orEmail}
            <span className="h-px flex-1 bg-border" />
          </div>
        </>
      )}
      <form className="space-y-4" onSubmit={submit}>
        <div>
          <FieldLabel htmlFor="email">{COPY.email}</FieldLabel>
          <TextInput
            id="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </div>
        <div>
          <FieldLabel htmlFor="password">{COPY.password}</FieldLabel>
          <div className="relative">
            <TextInput
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pr-12"
            />
            <button
              type="button"
              className="absolute top-1/2 right-1 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-lg text-ink-muted hover:text-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]"
              aria-label={showPassword ? "隱藏密碼" : "顯示密碼"}
              aria-pressed={showPassword}
              onClick={() => setShowPassword((v) => !v)}
            >
              {showPassword ? <EyeOffIcon /> : <EyeIcon />}
            </button>
          </div>
        </div>
        {mode === "login" && (
          <Link href="/forgot-password" className="text-sm text-ink underline-offset-4 hover:underline">
            {COPY.forgotPassword}
          </Link>
        )}
        {message && <p className="text-sm text-danger">{message}</p>}
        <Button type="submit" className="w-full" disabled={pending}>
          {mode === "login" ? COPY.login : COPY.signup}
        </Button>
      </form>
      <p className="text-center text-sm text-ink-muted">
        {mode === "login" ? COPY.noAccount : COPY.hasAccount}{" "}
        <Link
          href={mode === "login" ? "/signup" : "/login"}
          className="font-medium text-ink underline-offset-4 hover:underline"
        >
          {mode === "login" ? COPY.signup : COPY.login}
        </Link>
      </p>
    </div>
  );
}

function EyeIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z" />
      <circle cx="12" cy="12" r="2.5" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path d="M3 3l18 18" strokeLinecap="round" />
      <path d="M9.9 5.7A10.4 10.4 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-3.2 3.7" />
      <path d="M6.1 6.6C3.8 8.3 2.5 12 2.5 12S6 18.5 12 18.5c1.4 0 2.7-.3 3.8-.8" />
    </svg>
  );
}
