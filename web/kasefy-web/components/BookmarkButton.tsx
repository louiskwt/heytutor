"use client";

import { useRouter } from "next/navigation";
import { caseNumber } from "@/lib/format";
import { useMockStore } from "@/lib/mock-store";
import type { CaseRecord } from "@/lib/types";
import { Button } from "./ui";

export function BookmarkButton({
  caseRecord,
  compact,
}: {
  caseRecord: CaseRecord;
  compact?: boolean;
}) {
  const router = useRouter();
  const { loggedIn, isBookmarked, toggleBookmark } = useMockStore();
  const number = caseNumber(caseRecord.id, caseRecord.kind);
  const saved = loggedIn && isBookmarked(number);

  function onClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!loggedIn) {
      const returnTo = `/cases/${number}?save=1`;
      router.push(
        `/login?return=${encodeURIComponent(returnTo)}&reason=${encodeURIComponent("登入後即可收藏這個個案")}`,
      );
      return;
    }
    toggleBookmark(number);
  }

  return (
    <Button
      type="button"
      variant="secondary"
      className={compact ? "min-h-11 px-3" : undefined}
      aria-pressed={saved}
      onClick={onClick}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {saved ? "已收藏" : "收藏"}
    </Button>
  );
}
