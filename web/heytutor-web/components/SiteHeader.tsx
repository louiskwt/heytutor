"use client";

import Link from "next/link";
import { COPY } from "@/lib/texts";
import { useMockStore } from "@/lib/mock-store";
import { Button } from "./ui";

export function SiteHeader({ compact }: { compact?: boolean }) {
  const { loggedIn, user, logout } = useMockStore();

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <div>
          <Link href="/" className="text-lg font-semibold tracking-tight text-ink">
            {COPY.brand}
          </Link>
          {!compact && (
            <p className="mt-0.5 text-sm text-ink-muted">{COPY.tagline}</p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {loggedIn ? (
            <>
              <span className="hidden max-w-[12rem] truncate text-sm text-ink-muted sm:block">
                {user?.email}
              </span>
              <Button variant="secondary" type="button" onClick={logout}>
                登出
              </Button>
            </>
          ) : (
            <Link href="/login">
              <Button variant="secondary">{COPY.login}</Button>
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}