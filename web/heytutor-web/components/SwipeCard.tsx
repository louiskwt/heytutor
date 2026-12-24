"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { CaseRecord } from "@/lib/types";
import { COPY } from "@/lib/texts";
import { caseNumber } from "@/lib/format";
import { CaseCardContent } from "./CaseCardContent";
import { Button, cn } from "./ui";

const STUB = 72;
const OPEN = 64;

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
    <div className="relative overflow-hidden rounded-xl border border-border bg-surface">
      <div
        className="absolute inset-y-0 right-0 flex w-[72px] items-stretch justify-center bg-match perforated-edge"
        aria-hidden
      >
        <span className="sr-only">{COPY.match}</span>
      </div>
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
          <CaseCardContent caseRecord={caseRecord} className="pr-20" />
          <div className="flex items-center justify-between gap-2 border-t border-border px-4 py-3 pr-20">
            <Link
              href={href}
              className="inline-flex min-h-11 items-center text-sm font-medium text-ink underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--focus)]"
              onPointerDown={(e) => e.stopPropagation()}
            >
              查看詳情
            </Link>
          </div>
        </div>
      </div>
      <div
        className="absolute inset-y-0 right-0 flex items-center justify-center"
        style={{ width: STUB }}
      >
        <Button
          type="button"
          variant="match"
          className="min-h-11 min-w-[3.5rem] px-3"
          onClick={onMatch}
          style={{ transform: `translateX(${Math.max(0, -offset - 8)}px)` }}
        >
          {COPY.match}
        </Button>
      </div>
    </div>
  );
}
