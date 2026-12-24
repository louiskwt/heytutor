"use client";

import { useMockStore } from "@/lib/mock-store";
import { resolveAllCases } from "@/lib/resolve-case";
import { caseNumber } from "@/lib/format";
import { Button, Chip } from "./ui";
import { useState } from "react";

export function ApplicationsView() {
  const { applications, matches, respondApplication, isPremium, ownCases } = useMockStore();
  const [tab, setTab] = useState<"received" | "sent" | "matched">("received");
  const cases = resolveAllCases(ownCases);

  const received = applications.filter((a) => a.direction === "received");
  const sent = applications.filter((a) => a.direction === "sent");

  const list = tab === "received" ? received : tab === "sent" ? sent : [];

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-4 py-6">
      <h1 className="text-2xl font-semibold text-ink">申請</h1>
      <div className="flex gap-2">
        <Chip active={tab === "received"} onClick={() => setTab("received")}>收到</Chip>
        <Chip active={tab === "sent"} onClick={() => setTab("sent")}>已送出</Chip>
        <Chip active={tab === "matched"} onClick={() => setTab("matched")}>配對紀錄</Chip>
      </div>

      {tab === "matched" ? (
        <div className="space-y-3">
          {matches.map((m) => (
            <div key={m.id} className="rounded-xl border border-border bg-surface p-4 text-sm">
              <p>學生個案 S{m.studentCaseId} · 導師 T{m.tutorCaseId}</p>
              <p className="mt-2 font-medium text-teal-ink">{m.contactLine}</p>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {list.map((app) => {
            const target = cases.find((c) => c.id === app.targetCaseId);
            const label = target ? caseNumber(target.id, target.kind) : String(app.targetCaseId);
            return (
              <div key={app.id} className="rounded-xl border border-border bg-surface p-4">
                <p className="font-medium">{label}</p>
                <p className={statusClass(app.status)}>{statusLabel(app.status)}</p>
                {tab === "received" && app.status === "pending" && (
                  <div className="mt-3 flex gap-2">
                    <Button type="button" variant="match" onClick={() => respondApplication(app.id, "accept")}>接受</Button>
                    <Button type="button" variant="secondary" onClick={() => respondApplication(app.id, "decline")}>拒絕</Button>
                  </div>
                )}
                {tab === "received" && app.status === "missed" && !isPremium && (
                  <p className="mt-2 text-sm text-ink-muted">此申請已錯過。升級付費會員後仍可接受。</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function statusLabel(status: string) {
  if (status === "pending") return "等待回覆";
  if (status === "accepted") return "已接受";
  if (status === "declined") return "已拒絕";
  if (status === "missed") return "已錯過";
  if (status === "withdrawn") return "已撤回";
  return status;
}

function statusClass(status: string) {
  if (status === "accepted") return "text-sm font-medium text-teal-ink";
  if (status === "declined" || status === "missed") return "text-sm font-medium text-coral-ink";
  return "text-sm text-ink-muted";
}
