"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { readHomeView, writeHomeView } from "@/lib/home-view";
import { cn } from "./ui";
import { useState } from "react";

const items = [
  { href: "/", label: "主頁", match: /^\/(tutors)?$/ },
  { href: "/publish", label: "刊登", match: /^\/publish/ },
  { href: "/me/applications", label: "申請", match: /^\/me\/applications/ },
  {
    href: "/me",
    label: "我的",
    match: /^\/me(\/|$)/,
    exclude: /^\/me\/applications/,
    profile: true,
  },
];

export function AppNav() {
  const pathname = usePathname();
  const [homeView, setHomeView] = useState<"student" | "tutor">(() => readHomeView());
  const homeHref = homeView === "tutor" ? "/tutors" : "/";
  const hide =
    pathname.startsWith("/login") ||
    pathname.startsWith("/signup") ||
    pathname.startsWith("/forgot-password") ||
    pathname.startsWith("/reset-password") ||
    pathname.startsWith("/check-email") ||
    /^\/cases\/[^/]+$/.test(pathname);

  if (hide) return null;

  return (
    <>
      <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 backdrop-blur-sm md:hidden">
        <ul className="mx-auto grid max-w-lg grid-cols-4">
          {items.map((item) => {
            const active =
              item.match.test(pathname) &&
              (!item.exclude || !item.exclude.test(pathname));
            return (
              <li key={item.href}>
                <Link
                  href={item.href === "/" ? homeHref : item.href}
                  className={cn(
                    "flex min-h-14 flex-col items-center justify-center text-xs",
                    active ? "font-semibold text-blue" : "text-ink-muted",
                  )}
                  aria-current={active ? "page" : undefined}
                  aria-label={item.profile ? item.label : undefined}
                  onClick={() => {
                    if (item.href === "/") {
                      const next = pathname.startsWith("/tutors") ? "tutor" : "student";
                      writeHomeView(next);
                      setHomeView(next);
                    }
                  }}
                >
                  {item.profile ? (
                    <ProfileIcon active={active} />
                  ) : (
                    item.label
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <nav className="hidden h-[var(--desktop-nav-h)] border-b border-border bg-surface md:block">
        <div className="mx-auto flex h-full max-w-6xl gap-6 px-4">
          {items.map((item) => {
            const active =
              item.match.test(pathname) &&
              (!item.exclude || !item.exclude.test(pathname));
            return (
              <Link
                key={item.href}
                href={item.href === "/" ? homeHref : item.href}
                aria-current={active ? "page" : undefined}
                aria-label={item.profile ? item.label : undefined}
                className={cn(
                  "border-b-2 py-3 text-sm",
                  active
                    ? "border-blue font-semibold text-blue"
                    : "border-transparent text-ink-muted hover:text-ink",
                  item.profile && "ml-auto flex min-h-11 items-center border-b-0 py-0",
                )}
              >
                {item.profile ? (
                  <ProfileIcon active={active} />
                ) : (
                  item.label
                )}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}

function ProfileIcon({ active }: { active: boolean }) {
  return (
    <span
      className={cn(
        "flex size-8 items-center justify-center rounded-full border",
        active
          ? "border-blue bg-blue text-white"
          : "border-border bg-bg text-ink-muted",
      )}
      aria-hidden
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="8" r="3.25" stroke="currentColor" strokeWidth="1.7" />
        <path
          d="M5.5 19c1.4-3.2 3.6-4.8 6.5-4.8s5.1 1.6 6.5 4.8"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
    </span>
  );
}
