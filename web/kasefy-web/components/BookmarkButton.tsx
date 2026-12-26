"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { caseNumber } from "@/lib/format";
import { useSession } from "@/lib/session";
import type { CaseRecord } from "@/lib/types";
import { createClient } from "@/utils/supabase/client";
import { Button } from "./ui";

export function BookmarkButton({
  caseRecord,
  compact,
}: {
  caseRecord: CaseRecord;
  compact?: boolean;
}) {
  const router = useRouter();
  const { user } = useSession();
  const number = caseNumber(caseRecord.id, caseRecord.kind);
  const [saved, setSaved] = useState(false);
  const pressed = Boolean(user) && saved;

  useEffect(() => {
    if (!user) return;
    const supabase = createClient();
    supabase.rpc("list_my_bookmarks").then(({ data }) => {
      const items = (data as Array<{ number: string }>) ?? [];
      setSaved(items.some((item) => item.number === number));
    });
  }, [number, user]);

  async function onClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      const returnTo = `/cases/${number}?save=1`;
      router.push(
        `/login?return=${encodeURIComponent(returnTo)}&reason=${encodeURIComponent("登入後即可收藏這個個案")}`,
      );
      return;
    }
    const supabase = createClient();
    if (saved) {
      await supabase.rpc("remove_bookmark", { p_number: number });
      setSaved(false);
    } else {
      await supabase.rpc("save_bookmark", { p_number: number });
      setSaved(true);
    }
  }

  return (
    <Button
      type="button"
      variant="secondary"
      className={compact ? "min-h-11 px-3" : undefined}
      aria-pressed={pressed}
      onClick={onClick}
      onPointerDown={(e) => e.stopPropagation()}
    >
      {pressed ? "已收藏" : "收藏"}
    </Button>
  );
}
