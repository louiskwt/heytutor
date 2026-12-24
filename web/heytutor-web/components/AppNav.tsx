"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMockStore } from "@/lib/mock-store";
import { cn } from "./ui";

const items = [
  { href: "/", label: "主頁", match: /^\/(tutors)?$/ },
  { href: "/publish", label: "刊登", match: /^\/publish/ },
  { href: "/me/applications", label: "申請", match: /^\/me\/applications/ },
  { href: "/me", label: "我的", match: /^\/me(\/|$)/, exclude: /^\/me\/applications/ },
];

export function AppNav() {
  const pathname = usePathname();
  const { lastHomeView, setLastHomeView } = useMockStore();
  const homeHref = lastHomeView === "tutor" ? "/tutors" : "/";
  const hide =
    pathname.startsWith("/login") ||
    pathname.startsWith("/signup") ||
    pathname.startsWith("/forgot-password") ||
    pathname.startsWith("/reset-password") ||
    pathname.startsWith("/check-email") ||
    pathname.startsWith("/mock") ||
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
                    active ? "font-semibold text-ink" : "text-ink-muted",
                  )}
                  onClick={() => {
                    if (item.href === "/") {
                      setLastHomeView(pathname.startsWith("/tutors") ? "tutor" : "student");
                    }
                  }}
                >
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <nav className="hidden border-b border-border bg-surface md:block">
        <div className="mx-auto flex max-w-6xl gap-6 px-4">
          {items.map((item) => {
            const active =
              item.match.test(pathname) &&
              (!item.exclude || !item.exclude.test(pathname));
            return (
              <Link
                key={item.href}
                href={item.href === "/" ? homeHref : item.href}
                className={cn(
                  "border-b-2 py-3 text-sm",
                  active
                    ? "border-ink font-semibold text-ink"
                    : "border-transparent text-ink-muted hover:text-ink",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}