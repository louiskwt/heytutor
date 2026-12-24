export const instant = false;

import { CaseFormWizard } from "@/components/CaseFormWizard";
import { getMyCase } from "@/lib/data";

export default async function EditCasePage({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  const record = await getMyCase(number.toUpperCase());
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
  return <CaseFormWizard kind={record.kind} initial={record} editMode />;
}
