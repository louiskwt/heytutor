"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import { COPY } from "@/lib/texts";
import { useSession } from "@/lib/session";
import { createClient } from "@/utils/supabase/client";
import { BrandLockup } from "./BrandLockup";
import { Button } from "./ui";

export function SiteHeader({ compact }: { compact?: boolean }) {
  const router = useRouter();
  const { user, loading } = useSession();
  const mounted = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );

  async function logout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-sm">
      <div className="mx-auto flex h-[var(--header-h)] max-w-6xl items-center justify-between gap-3 px-4">
        <Link
          href="/"
          className="min-w-0 rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]"
          aria-label={COPY.brand}
        >
          <BrandLockup markSize={compact ? 28 : 36} />
        </Link>
        <div className="flex items-center gap-2">
          {!mounted || loading ? null : user ? (
            <>
              <span className="hidden max-w-[12rem] truncate text-sm text-ink-muted sm:block">
                {user.email}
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
