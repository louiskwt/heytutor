import Link from "next/link";
import { Suspense } from "react";
import { safeReturnPath } from "@/lib/safe-return";
import { COPY } from "@/lib/texts";

export default function CheckEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ return?: string }>;
}) {
  return (
    <Suspense fallback={<p className="px-4 py-12 text-center text-sm text-ink-muted">載入中…</p>}>
      <CheckEmailBody searchParams={searchParams} />
    </Suspense>
  );
}

async function CheckEmailBody({
  searchParams,
}: {
  searchParams: Promise<{ return?: string }>;
}) {
  const { return: returnTo } = await searchParams;
  const loginHref = `/login?return=${encodeURIComponent(safeReturnPath(returnTo))}`;
  return (
    <div className="mx-auto max-w-sm space-y-4 px-4 py-12 text-center">
      <h1 className="text-2xl font-semibold text-ink">{COPY.checkEmailTitle}</h1>
      <p className="text-ink-muted">{COPY.checkEmailBody}</p>
      <Link href={loginHref} className="font-medium text-ink underline-offset-4 hover:underline">
        返回登入
      </Link>
    </div>
  );
}
