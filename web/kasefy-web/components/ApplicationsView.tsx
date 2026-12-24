"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { rpcErrorMessage, type ProfileRow } from "@/lib/mappers";
import { useSession } from "@/lib/session";
import type { ApplicationRecord, MatchRecord } from "@/lib/types";
import { createClient } from "@/utils/supabase/client";
import { Button, Chip } from "./ui";

type MatchPayload = {
  id: number;
  studentCaseId: number;
  tutorCaseId: number;
  createdAt: string;
  contact?: { phone?: string; phoneIsWhatsapp?: boolean; wechat?: string };
};

export function ApplicationsView() {
  const router = useRouter();
  const { user, loading } = useSession();
  const [tab, setTab] = useState<"received" | "sent" | "matched">("received");
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [matches, setMatches] = useState<MatchRecord[]>([]);
  const [isPremium, setIsPremium] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function reload() {
    const supabase = createClient();
    const [appsResult, matchesResult, profileResult] = await Promise.all([
      supabase.rpc("list_my_applications"),
      supabase.rpc("list_my_matches"),
      supabase.rpc("get_my_profile"),
    ]);
    setApplications((appsResult.data as ApplicationRecord[]) ?? []);
    setMatches(
      ((matchesResult.data as MatchPayload[]) ?? []).map((item) => ({
        id: item.id,
        studentCaseId: item.studentCaseId,
        tutorCaseId: item.tutorCaseId,
        createdAt: item.createdAt,
        contactLine: formatContact(item.contact),
      })),
    );
    const profile = profileResult.data as ProfileRow | null;
    setIsPremium(Boolean(profile?.premium_until && new Date(profile.premium_until) > new Date()));
  }

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.push("/login?return=/me/applications");
      return;
    }
    const supabase = createClient();
    Promise.all([
      supabase.rpc("list_my_applications"),
      supabase.rpc("list_my_matches"),
      supabase.rpc("get_my_profile"),
    ]).then(([appsResult, matchesResult, profileResult]) => {
      setApplications((appsResult.data as ApplicationRecord[]) ?? []);
      setMatches(
        ((matchesResult.data as MatchPayload[]) ?? []).map((item) => ({
          id: item.id,
          studentCaseId: item.studentCaseId,
          tutorCaseId: item.tutorCaseId,
          createdAt: item.createdAt,
          contactLine: formatContact(item.contact),
        })),
      );
      const profile = profileResult.data as ProfileRow | null;
      setIsPremium(Boolean(profile?.premium_until && new Date(profile.premium_until) > new Date()));
    });
  }, [loading, router, user]);

  async function respond(id: number, action: "accept" | "decline") {
    const supabase = createClient();
    const { error: respondError } = await supabase.rpc(
      action === "accept" ? "accept_application" : "decline_application",
      { p_application_id: id },
    );
    if (respondError) setError(rpcErrorMessage(respondError));
    await reload();
  }

  async function withdraw(id: number) {
    const supabase = createClient();
    const { error: withdrawError } = await supabase.rpc("withdraw_application", {
      p_application_id: id,
    });
    if (withdrawError) setError(rpcErrorMessage(withdrawError));
    await reload();
  }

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
      {error && <p className="text-sm text-danger">{error}</p>}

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
          {list.map((app) => (
            <div key={app.id} className="rounded-xl border border-border bg-surface p-4">
              <p className="font-medium">申請 #{app.id}</p>
              <p className={statusClass(app.status)}>{statusLabel(app.status)}</p>
              {tab === "received" && app.status === "pending" && (
                <div className="mt-3 flex gap-2">
                  <Button type="button" variant="match" onClick={() => respond(app.id, "accept")}>接受</Button>
                  <Button type="button" variant="secondary" onClick={() => respond(app.id, "decline")}>拒絕</Button>
                </div>
              )}
              {tab === "received" && app.status === "missed" && isPremium && (
                <div className="mt-3">
                  <Button type="button" variant="match" onClick={() => respond(app.id, "accept")}>接受</Button>
                </div>
              )}
              {tab === "received" && app.status === "missed" && !isPremium && (
                <p className="mt-2 text-sm text-ink-muted">此申請已錯過。升級付費會員後仍可接受。</p>
              )}
              {tab === "sent" && app.status === "pending" && (
                <div className="mt-3">
                  <Button type="button" variant="secondary" onClick={() => withdraw(app.id)}>撤回</Button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function formatContact(contact?: MatchPayload["contact"]) {
  if (!contact?.phone) return "尚未提供聯絡方式";
  return `電話：${contact.phone}${contact.phoneIsWhatsapp ? "（WhatsApp）" : ""}${
    contact.wechat ? ` · 微信：${contact.wechat}` : ""
  }`;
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
