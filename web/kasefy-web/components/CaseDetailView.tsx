"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { caseNumber, formatFee } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { CaseRecord } from "@/lib/types";
import { createClient } from "@/utils/supabase/client";
import { BookmarkButton } from "./BookmarkButton";
import { CaseProfileSummary } from "./CaseProfileSummary";
import { MatchFlow } from "./MatchFlow";
import { Button } from "./ui";

export function CaseDetailView({ caseRecord }: { caseRecord: CaseRecord }) {
  const [matchOpen, setMatchOpen] = useState(false);
  const [views, setViews] = useState(caseRecord.viewCount);
  const fee = formatFee(caseRecord.feeMin, caseRecord.feeMax);
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user } = useSession();
  const number = caseNumber(caseRecord.id, caseRecord.kind);
  const matches = caseRecord.kind === "tutor" ? caseRecord.lifetimeMatchCount : undefined;

  useEffect(() => {
    if (!user || searchParams.get("save") !== "1") return;
    const supabase = createClient();
    supabase.rpc("save_bookmark", { p_number: number }).then(() => {
      router.replace(`/cases/${number}`);
    });
  }, [number, router, searchParams, user]);

  useEffect(() => {
    if (caseRecord.status !== "open") return;
    fetch(`/api/cases/${number}/views`, { method: "POST" })
      .then((response) => response.json())
      .then((payload: { viewCount?: number }) => {
        if (typeof payload.viewCount === "number") setViews(payload.viewCount);
      })
      .catch(() => undefined);
  }, [caseRecord.status, number]);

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
    <div className="sticky top-24 space-y-3 rounded-xl border border-border bg-surface p-4">
      <p className="text-lg font-semibold">{fee}</p>
      <Button type="button" variant="match" className="w-full" onClick={onMatch}>
        配對
      </Button>
    </div>
  );
}

function MobileMatchBar({
  fee,
  onMatch,
}: {
  fee: string;
  onMatch: () => void;
}) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface p-3 md:hidden">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
        <p className="font-semibold">{fee}</p>
        <Button type="button" variant="match" onClick={onMatch}>
          配對
        </Button>
      </div>
    </div>
  );
}
