"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { CaseRecord } from "@/lib/types";
import { COPY } from "@/lib/texts";
import { caseNumber } from "@/lib/format";
import { BookmarkButton } from "./BookmarkButton";
import { CaseCardContent } from "./CaseCardContent";
import { Button, cn } from "./ui";

const OPEN = 56;

export function SwipeCard({
  caseRecord,
  nudge,
  onMatch,
}: {
  caseRecord: CaseRecord;
  nudge?: boolean;
  onMatch: () => void;
}) {
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startX = useRef(0);
  const startOffset = useRef(0);
  const href = `/cases/${caseNumber(caseRecord.id, caseRecord.kind)}`;

  useEffect(() => {
    if (!nudge) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mq.matches) return;
    let cancel = false;
    const raf = requestAnimationFrame(() => {
      if (cancel) return;
      setOffset(-12);
    });
    const t = window.setTimeout(() => {
      if (!cancel) setOffset(0);
    }, 600);
    return () => {
      cancel = true;
      cancelAnimationFrame(raf);
      window.clearTimeout(t);
    };
  }, [nudge]);

  function onPointerDown(e: React.PointerEvent) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if ((e.target as HTMLElement).closest("a, button")) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    startX.current = e.clientX;
    startOffset.current = offset;
    setDragging(true);
  }

  function onPointerMove(e: React.PointerEvent) {
    if (!dragging) return;
    const delta = e.clientX - startX.current;
    const next = Math.min(0, Math.max(-OPEN, startOffset.current + delta));
    setOffset(next);
  }

  function onPointerUp() {
    setDragging(false);
    setOffset((o) => (o < -OPEN / 2 ? -OPEN : 0));
  }

  return (
    <div className="relative overflow-hidden rounded-xl border border-border bg-surface shadow-[0_8px_24px_-18px_rgba(30,41,59,0.45)]">
      <div
        className="absolute inset-y-0 right-0 flex w-14 items-center justify-center bg-blue"
        aria-hidden
      />
      <div
        className={cn(
          "relative bg-surface transition-transform duration-200 ease-out",
          !dragging && "will-change-transform",
        )}
        style={{ transform: `translateX(${offset}px)` }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <div className="touch-pan-y">
          <CaseCardContent caseRecord={caseRecord} />
          <div className="flex items-center justify-between gap-2 border-t border-border px-4 py-3">
            <Link
              href={href}
              className="inline-flex min-h-11 items-center text-sm font-medium text-ink underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]"
              onPointerDown={(e) => e.stopPropagation()}
            >
              查看詳情
            </Link>
            <div className="flex items-center gap-2">
              <BookmarkButton caseRecord={caseRecord} compact />
              <Button
                type="button"
                variant="match"
                className="min-h-11 px-4"
                onClick={onMatch}
                onPointerDown={(e) => e.stopPropagation()}
              >
                {COPY.match}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
