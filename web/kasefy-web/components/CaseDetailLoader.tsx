"use client";

import { Suspense } from "react";
import { useMockStore } from "@/lib/mock-store";
import { resolveCase } from "@/lib/resolve-case";
import type { CaseRecord } from "@/lib/types";
import { CaseDetailView } from "./CaseDetailView";

export function CaseDetailLoader({
  number,
  sample,
}: {
  number: string;
  sample: CaseRecord | null;
}) {
  const { ownCases } = useMockStore();
  const caseRecord = resolveCase(number, ownCases) ?? sample;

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
