"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useMemo, useState } from "react";
import { useMockStore } from "@/lib/mock-store";
import { mergeCatalog } from "@/lib/resolve-case";
import type { CaseRecord, LandingFilters } from "@/lib/types";
import { filterCases } from "@/lib/search";
import { COPY } from "@/lib/texts";
import { SwipeCard } from "./SwipeCard";
import { FilterBar, FilterSheet } from "./FilterSheet";
import { ViewSwitch } from "./ViewSwitch";
import { TextInput } from "./ui";
import { MatchFlow } from "./MatchFlow";

export function LandingFeed({
  kind,
  cases,
}: {
  kind: CaseRecord["kind"];
  cases: CaseRecord[];
}) {
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<LandingFilters>({
    subjects: [],
    areas: [],
    modes: [],
  });
  const [sheetOpen, setSheetOpen] = useState(false);
  const [matchTarget, setMatchTarget] = useState<CaseRecord | null>(null);
  const { ownCases } = useMockStore();
  const catalog = useMemo(
    () =>
      mergeCatalog(cases, ownCases.filter((item) => item.kind === kind)).filter(
        (item) => item.status === "open",
      ),
    [cases, kind, ownCases],
  );

  const filtered = useMemo(
    () => filterCases(catalog, query, filters),
    [catalog, query, filters],
  );

  const otherKind = kind === "student" ? "tutor" : "student";
  const otherHasResults = useMemo(() => {
    const all = filterCases(
      catalog.filter((c) => c.kind === otherKind),
      query,
      filters,
    );
    return all.length > 0 && filtered.length === 0;
  }, [catalog, filtered.length, filters, otherKind, query]);

  return (
    <>
      <div className="mx-auto max-w-6xl px-4 pt-4">
        <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">
          {COPY.tagline}
        </h1>
      </div>

      <div className="feed-sticky sticky z-20 border-b border-border bg-bg/95 px-4 pt-3 pb-3 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl flex-col gap-3">
          <label className="relative block">
            <span className="sr-only">{COPY.searchPlaceholder}</span>
            <svg
              aria-hidden
              viewBox="0 0 24 24"
              className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-ink-muted"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
            >
              <circle cx="11" cy="11" r="6.5" />
              <path d="M16 16.5 20 20.5" strokeLinecap="round" />
            </svg>
            <TextInput
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={COPY.searchPlaceholder}
              className="min-h-12 rounded-full bg-surface pl-11 focus-visible:border-blue"
            />
          </label>
          <ViewSwitch />
          <div className="flex items-center justify-end gap-3">
            <FilterBar
              filters={filters}
              onChange={setFilters}
              onOpenSheet={() => setSheetOpen(true)}
            />
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-6xl px-4 py-4 pb-24 md:pb-8">
        {filtered.length === 0 ? (
          <Box className="rounded-xl border border-dashed border-border bg-surface px-6 py-12 text-center text-ink-muted">
            <p>{kind === "student" ? COPY.emptyStudent : COPY.emptyTutor}</p>
            {otherHasResults && (
              <p className="mt-2 text-sm">
                {COPY.otherViewHint}{" "}
                <Link
                  href={otherKind === "tutor" ? "/tutors" : "/"}
                  className="font-medium text-blue underline-offset-4 hover:underline"
                >
                  {COPY.otherViewLink}
                </Link>
              </p>
            )}
          </Box>
        ) : (
          <Box className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {filtered.map((item, index) => (
              <SwipeCard
                key={`${item.kind}-${item.id}`}
                caseRecord={item}
                nudge={index === 0}
                onMatch={() => setMatchTarget(item)}
              />
            ))}
          </Box>
        )}
      </main>

      <FilterSheet
        open={sheetOpen}
        filters={filters}
        onChange={setFilters}
        onClose={() => setSheetOpen(false)}
      />

      {matchTarget && (
        <MatchFlow target={matchTarget} onClose={() => setMatchTarget(null)} />
      )}
    </>
  );
}

function Box({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={className}>{children}</div>;
}
