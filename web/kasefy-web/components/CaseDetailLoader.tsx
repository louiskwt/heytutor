"use client";

import { Suspense, useEffect, useState } from "react";
import { toCaseRecord } from "@/lib/mappers";
import type { CaseRecord } from "@/lib/types";
import { createClient } from "@/utils/supabase/client";
import { CaseDetailView } from "./CaseDetailView";

export function CaseDetailLoader({
  number,
  initial,
}: {
  number: string;
  initial: CaseRecord | null;
}) {
  const [caseRecord, setCaseRecord] = useState<CaseRecord | null>(initial);

  useEffect(() => {
    if (initial) return;
    const supabase = createClient();
    supabase.rpc("get_my_case", { p_number: number }).then(({ data }) => {
      if (data) setCaseRecord(toCaseRecord(data as Record<string, unknown>));
    });
  }, [initial, number]);

  if (!caseRecord) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="text-2xl font-semibold text-ink">找不到個案</h1>
        <p className="mt-2 text-sm text-ink-muted">
          這個編號不存在，或已不能公開瀏覽。
        </p>
      </div>
    );
  }

  return (
    <Suspense fallback={<p className="px-4 py-6 text-sm text-ink-muted">載入中…</p>}>
      <CaseDetailView caseRecord={caseRecord} />
    </Suspense>
  );
}
