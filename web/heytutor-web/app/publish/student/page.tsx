import { Suspense } from "react";
import { CaseFormWizard } from "@/components/CaseFormWizard";

export const instant = false;

export default function Page() {
  return (
    <Suspense fallback={<p className="px-4 py-6 text-sm text-ink-muted">載入中…</p>}>
      <CaseFormWizard kind="student" />
    </Suspense>
  );
}
