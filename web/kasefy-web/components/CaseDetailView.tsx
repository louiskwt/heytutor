"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { caseNumber, formatFee } from "@/lib/format";
import { useMockStore } from "@/lib/mock-store";
import type { CaseRecord } from "@/lib/types";
import { COPY } from "@/lib/texts";
import { BookmarkButton } from "./BookmarkButton";
import { CaseProfileSummary } from "./CaseProfileSummary";
import { MatchFlow } from "./MatchFlow";
import { Button } from "./ui";

export function CaseDetailView({ caseRecord }: { caseRecord: CaseRecord }) {
  const [matchOpen, setMatchOpen] = useState(false);
  const fee = formatFee(caseRecord.feeMin, caseRecord.feeMax);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { loggedIn, saveBookmark, ownCases, recordCaseView, viewCounts, tutorMatchCount } =
    useMockStore();
  const number = caseNumber(caseRecord.id, caseRecord.kind);
  const viewerIsOwner =
    loggedIn &&
    ownCases.some(
      (item) => item.id === caseRecord.id && item.kind === caseRecord.kind,
    );
  const views = viewCounts[number];
  const matches =
    caseRecord.kind === "tutor" ? tutorMatchCount(caseRecord.ownerId) : undefined;

  useEffect(() => {
    if (!loggedIn || searchParams.get("save") !== "1") return;
    saveBookmark(number);
    router.replace(`/cases/${number}`);
  }, [loggedIn, number, router, saveBookmark, searchParams]);

  useEffect(() => {
    if (caseRecord.status !== "open") return;
    recordCaseView(number, viewerIsOwner);
  }, [caseRecord.status, loggedIn, number, recordCaseView, viewerIsOwner]);

  return (
    <>
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 pb-28 md:grid-cols-[1fr_280px] md:pb-8">
        <div className="space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              {(views !== undefined || matches !== undefined) && (
                <p className="text-sm text-ink-muted">
                  {views !== undefined ? `瀏覽 ${views} 次` : null}
                  {views !== undefined && matches !== undefined ? " · " : null}
                  {matches !== undefined ? `累計成功配對 ${matches} 次` : null}
                </p>
              )}
            </div>
            <BookmarkButton caseRecord={caseRecord} />
          </div>
          <CaseProfileSummary caseRecord={caseRecord} />
        </div>

        <aside className="hidden md:block">
          <AsidePanel fee={fee} onMatch={() => setMatchOpen(true)} />
        </aside>
      </div>

      <MobileMatchBar fee={fee} onMatch={() => setMatchOpen(true)} />

      {matchOpen && <MatchFlow target={caseRecord} onClose={() => setMatchOpen(false)} />}
    </>
  );
}

function AsidePanel({
  fee,
  onMatch,
}: {
  fee: string;
  onMatch: () => void;
}) {
  return (
    <div className="sticky top-24 space-y-4 rounded-xl border border-border bg-surface p-4">
      <p className="tabular-nums text-xl font-semibold text-ink">{fee}</p>
      <Button type="button" variant="match" className="w-full" onClick={onMatch}>
        {COPY.match}
      </Button>
      <p className="text-sm text-ink-muted">配對成功後才會交換聯絡方式。</p>
    </div>
  );
}

function MobileMatchBar({ fee, onMatch }: { fee: string; onMatch: () => void }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-3 border-t border-border bg-surface px-4 py-3 md:hidden">
      <p className="min-w-0 truncate tabular-nums font-semibold text-ink">{fee}</p>
      <Button type="button" variant="match" className="shrink-0" onClick={onMatch}>
        {COPY.match}
      </Button>
    </div>
  );
}
