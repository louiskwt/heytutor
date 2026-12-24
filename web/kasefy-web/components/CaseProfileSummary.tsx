import Image from "next/image";
import {
  caseNumber,
  formatChoices,
  formatFee,
  formatLanguages,
  formatRemarks,
  formatAvailability,
  formatSchedule,
  formatSubjects,
  formatTeachGrades,
  studentIdentity,
  tutorIdentity,
} from "@/lib/format";
import type { CaseRecord } from "@/lib/types";

export function CaseProfileSummary({
  caseRecord,
  showIntro = true,
  heading = "h1",
}: {
  caseRecord: CaseRecord;
  showIntro?: boolean;
  heading?: "h1" | "h2";
}) {
  const Title = heading;
  const subjects = formatSubjects(caseRecord.subjects, 99);
  const number = caseNumber(caseRecord.id, caseRecord.kind);
  const fee = formatFee(caseRecord.feeMin, caseRecord.feeMax);
  const remarks = formatRemarks(caseRecord);

  return (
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
        <div className="min-w-0">
          <p className="tabular-nums text-sm text-ink-muted">{number}</p>
          <Title className="text-2xl font-semibold text-ink">
            {caseRecord.kind === "tutor"
              ? (caseRecord.tutorName ?? "導師")
              : subjects.display}
            {caseRecord.kind === "student" && subjects.extra > 0
              ? ` +${subjects.extra}`
              : ""}
          </Title>
          <p className="mt-1 text-base text-ink-muted">
            {caseRecord.kind === "student"
              ? studentIdentity(caseRecord)
              : tutorIdentity(caseRecord)}
          </p>
          {caseRecord.kind === "tutor" && (
            <p className="mt-1 text-sm text-ink">
              {subjects.display}
              {subjects.extra > 0 ? ` +${subjects.extra}` : ""}
            </p>
          )}
        </div>
      </header>

      <section className="space-y-4 rounded-xl border border-border bg-surface p-4">
        <h2 className="text-base font-semibold text-ink">配對條件</h2>
        <DetailRow
          label={caseRecord.kind === "student" ? "預算" : "收費"}
          value={fee}
        />
        <DetailRow label="模式" value={formatChoices(caseRecord.modes)} />
        <DetailRow label="地區" value={formatChoices(caseRecord.areas)} />
        <DetailRow label="大概位置" value={caseRecord.detailLocation} />
        <DetailRow label="堂數／時間" value={formatSchedule(caseRecord)} />
        <DetailRow label="可上課時間" value={formatAvailability(caseRecord.availability)} />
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
        {caseRecord.kind === "student" && caseRecord.noVideo && (
          <DetailRow label="視像" value="不接受視像" />
        )}
        {remarks && <DetailRow label="備註" value={remarks} />}
      </section>

      {showIntro && (
        <section>
          <h2 className="mb-2 text-base font-semibold">自我介紹</h2>
          <p className="whitespace-pre-wrap leading-relaxed text-ink">
            {caseRecord.selfIntro}
          </p>
        </section>
      )}
    </article>
  );
}

function AvatarFallback({ caseRecord }: { caseRecord: CaseRecord }) {
  return (
    <div className="flex size-20 items-center justify-center rounded-xl border border-border bg-bg text-ink-muted">
      {caseRecord.kind === "student" ? "學" : (caseRecord.tutorName?.[0] ?? "導")}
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
