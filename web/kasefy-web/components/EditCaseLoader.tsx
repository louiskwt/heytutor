"use client";

import { useMockStore } from "@/lib/mock-store";
import { listingKey, resolveCase } from "@/lib/resolve-case";
import { CaseFormWizard } from "./CaseFormWizard";

export function EditCaseLoader({ number }: { number: string }) {
  const { ownCases } = useMockStore();
  const record = resolveCase(number, ownCases);

  if (!record) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h1 className="text-2xl font-semibold text-ink">找不到個案</h1>
        <p className="mt-2 text-sm text-ink-muted">
          這個編號不存在，或已不能修改。
        </p>
      </div>
    );
  }

  return (
    <CaseFormWizard
      key={listingKey(record)}
      kind={record.kind}
      initial={record}
      editMode
    />
  );
}
