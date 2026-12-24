"use client";

import Image from "next/image";
import { useState } from "react";
import {
  caseNumber,
  formatChoices,
  formatFee,
  formatLanguages,
  formatRemarks,
  formatSchedule,
  formatSubjects,
  formatTeachGrades,
  studentIdentity,
  tutorIdentity,
} from "@/lib/format";
import type { CaseRecord } from "@/lib/types";
import { COPY } from "@/lib/texts";
import { CaseCardContent } from "./CaseCardContent";
import { MatchFlow } from "./MatchFlow";
import { Button } from "./ui";

export function CaseDetailView({ caseRecord }: { caseRecord: CaseRecord }) {
  const [matchOpen, setMatchOpen] = useState(false);
  const subjects = formatSubjects(caseRecord.subjects, 99);
  const number = caseNumber(caseRecord.id, caseRecord.kind);
  const fee = formatFee(caseRecord.feeMin, caseRecord.feeMax);

  return (
    <>
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-6 pb-28 md:grid-cols-[1fr_280px] md:pb-8">
        <article className="space-y-6">
          <header className="flex gap-4">
            {caseRecord.kind === "tutor" && caseRecord.tutorPhoto ? (
              <Image
                src={caseRecord.tutorPhoto}
                alt=""
                width={80}
                height={80}
                className="size-20 rounded-xl border border-border object-cover"
              />
            ) : (
              <AvatarFallback caseRecord={caseRecord} />
            )}
            <div>
              <p className="text-sm text-ink-muted">{number}</p>
              <h1 className="text-2xl font-semibold">
                {caseRecord.kind === "student"
                  ? studentIdentity(caseRecord)
                  : tutorIdentity(caseRecord)}
              </h1>
              <p className="mt-1 text-lg font-medium">
                {subjects.display}
                {subjects.extra > 0 ? ` +${subjects.extra}` : ""}
              </p>
            </div>
          </header>

          <section>
            <h2 className="mb-2 text-base font-semibold">自我介紹</h2>
            <p className="whitespace-pre-wrap leading-relaxed text-ink">
              {caseRecord.selfIntro}
            </p>
          </section>

          <section className="space-y-4 rounded-xl border border-border bg-surface p-4">
            <DetailRow label="收費" value={fee} />
            <DetailRow label="模式" value={formatChoices(caseRecord.modes)} />
            <DetailRow label="地區" value={formatChoices(caseRecord.areas)} />
            <DetailRow label="詳細地點" value={caseRecord.detailLocation} />
            <DetailRow label="堂數／時間" value={formatSchedule(caseRecord)} />
            {caseRecord.languages.length > 0 && (
              <DetailRow label="語言" value={formatLanguages(caseRecord.languages)} />
            )}
            {caseRecord.kind === "tutor" && (
              <>
                <DetailRow label="任教年級" value={formatTeachGrades(caseRecord)} />
                {caseRecord.examResults && (
                  <DetailRow label="公開試成績" value={caseRecord.examResults} />
                )}
                {caseRecord.freeTrial && <DetailRow label="試堂" value="免費試堂" />}
              </>
            )}
            {caseRecord.kind === "student" && caseRecord.grade && (
              <DetailRow label="年級" value={caseRecord.grade} />
            )}
            {caseRecord.kind === "student" && caseRecord.noVideo && (
              <DetailRow label="視像" value="不接受視像" />
            )}
            {formatRemarks(caseRecord) && (
              <DetailRow label="備註" value={formatRemarks(caseRecord)} />
            )}
          </section>
        </article>

        <aside className="hidden md:block">
          <AsidePanel fee={fee} caseRecord={caseRecord} onMatch={() => setMatchOpen(true)} />
        </aside>
      </div>

      <MobileMatchBar fee={fee} onMatch={() => setMatchOpen(true)} />

      {matchOpen && <MatchFlow target={caseRecord} onClose={() => setMatchOpen(false)} />}
    </>
  );
}

function AvatarFallback({ caseRecord }: { caseRecord: CaseRecord }) {
  return (
    <div className="flex size-20 items-center justify-center rounded-xl border border-border bg-bg text-ink-muted">
      {caseRecord.kind === "student" ? "學" : (caseRecord.tutorName?.[0] ?? "導")}
    </div>
  );
}

function AsidePanel({
  fee,
  caseRecord,
  onMatch,
}: {
  fee: string;
  caseRecord: CaseRecord;
  onMatch: () => void;
}) {
  return (
    <div className="sticky top-24 space-y-4 rounded-xl border border-border bg-surface p-4">
      <p className="tabular-nums text-xl font-semibold">{fee}</p>
      <Button type="button" variant="match" className="w-full" onClick={onMatch}>
        {COPY.match}
      </Button>
      <div className="rounded-lg border border-dashed border-border p-2">
        <p className="mb-2 text-xs text-ink-muted">卡片預覽</p>
        <CaseCardContent caseRecord={caseRecord} compact />
      </div>
    </div>
  );
}

function MobileMatchBar({ fee, onMatch }: { fee: string; onMatch: () => void }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-between gap-3 border-t border-border bg-surface px-4 py-3 md:hidden">
      <p className="tabular-nums font-semibold">{fee}</p>
      <Button type="button" variant="match" onClick={onMatch}>
        {COPY.match}
      </Button>
    </div>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <dl className="grid grid-cols-[5.5rem_1fr] gap-2 text-sm">
      <dt className="text-ink-muted">{label}</dt>
      <dd className="text-ink">{value}</dd>
    </dl>
  );
}
