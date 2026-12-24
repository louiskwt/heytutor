import Image from "next/image";
import {
  caseNumber,
  formatChoices,
  formatFee,
  formatSubjects,
  studentIdentity,
  tutorIdentity,
} from "@/lib/format";
import type { CaseRecord } from "@/lib/types";
import { cn } from "./ui";

export function CaseCardContent({
  caseRecord,
  compact,
  className,
}: {
  caseRecord: CaseRecord;
  compact?: boolean;
  className?: string;
}) {
  const subjects = formatSubjects(caseRecord.subjects);
  const number = caseNumber(caseRecord.id, caseRecord.kind);

  return (
    <article className={cn("flex h-full flex-col gap-3 p-4", className)}>
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className={cn("font-semibold leading-snug text-ink", compact ? "text-lg" : "text-xl")}>
            {subjects.display}
            {subjects.extra > 0 && (
              <span className="ml-1 text-base font-medium text-ink-muted">
                +{subjects.extra}
              </span>
            )}
          </p>
          <p className="mt-1 truncate text-sm text-ink-muted">
            {caseRecord.kind === "student"
              ? studentIdentity(caseRecord)
              : tutorIdentity(caseRecord)}
          </p>
        </div>
        {caseRecord.kind === "tutor" ? (
          caseRecord.tutorPhoto ? (
            <Image
              src={caseRecord.tutorPhoto}
              alt=""
              width={44}
              height={44}
              className="size-11 shrink-0 rounded-lg border border-border object-cover"
            />
          ) : (
            <div
              className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-border bg-bg text-sm font-semibold text-ink-muted"
              aria-hidden
            >
              {(caseRecord.tutorName ?? "導")[0]}
            </div>
          )
        ) : (
          <div
            className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-border bg-bg text-ink-muted"
            aria-hidden
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="1.5" />
              <path
                d="M5 20c1.5-4 4-6 7-6s5.5 2 7 6"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </div>
        )}
      </header>
      {caseRecord.kind === "tutor" && caseRecord.examResults && (
        <p className="text-sm text-ink-muted">{caseRecord.examResults}</p>
      )}
      <p className="tabular-nums text-lg font-semibold text-ink">
        {formatFee(caseRecord.feeMin, caseRecord.feeMax)}
      </p>
      <p className="text-sm text-ink-muted">
        {formatChoices(caseRecord.areas)} · {formatChoices(caseRecord.modes)}
      </p>
      <p className="mt-auto tabular-nums text-xs text-ink-muted">{number}</p>
    </article>
  );
}
