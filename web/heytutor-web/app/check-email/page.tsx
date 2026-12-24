import Link from "next/link";
import { COPY } from "@/lib/texts";

export default function CheckEmailPage() {
  return (
    <div className="mx-auto max-w-sm space-y-4 px-4 py-12 text-center">
      <h1 className="text-2xl font-semibold">{COPY.checkEmailTitle}</h1>
      <p className="text-ink-muted">{COPY.checkEmailBody}</p>
      <Link href="/login" className="font-medium text-ink underline-offset-4 hover:underline">返回登入</Link>
    </div>
  );
}
