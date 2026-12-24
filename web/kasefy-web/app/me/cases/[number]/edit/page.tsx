export const instant = false;

import { EditCaseLoader } from "@/components/EditCaseLoader";

export default async function EditCasePage({ params }: { params: Promise<{ number: string }> }) {
  const { number } = await params;
  return <EditCaseLoader number={number.toUpperCase()} />;
}
