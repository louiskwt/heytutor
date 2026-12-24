"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useMockStore } from "@/lib/mock-store";
import { caseNumber } from "@/lib/format";
import { resolveCase } from "@/lib/resolve-case";
import { CaseCardContent } from "./CaseCardContent";
import { Button, Chip } from "./ui";

export function MePage() {
  const router = useRouter();
  const {
    loggedIn,
    user,
    ownCases,
    contact,
    telegramLinked,
    setTelegramLinked,
    logout,
    savedNumbers,
    toggleBookmark,
  } = useMockStore();
  const [preview, setPreview] = useState<"card" | "page">("card");

  useEffect(() => {
    if (!loggedIn) router.push("/login?return=/me");
  }, [loggedIn, router]);

  if (!loggedIn) {
    return <p className="px-4 py-8 text-sm text-ink-muted">請先登入…</p>;
  }

  const primary = ownCases[0];

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-6 md:grid md:grid-cols-2 md:gap-8">
      <div className="space-y-6">
        <section>
          <h1 className="text-2xl font-semibold text-ink">我的</h1>
          <p className="text-sm text-ink-muted">{user?.email}</p>
        </section>

        <section className="space-y-3 rounded-xl border border-border bg-surface p-4">
          <h2 className="font-semibold">聯絡方式</h2>
          <p className="text-sm text-ink-muted">配對成功後才會向對方顯示。</p>
          {contact ? (
            <p className="text-sm">
              電話：{contact.phone}
              {contact.phoneIsWhatsapp ? "（WhatsApp）" : ""}
              {contact.wechat ? ` · 微信：${contact.wechat}` : ""}
            </p>
          ) : (
            <p className="text-sm text-ink-muted">尚未填寫</p>
          )}
        </section>

        <section className="space-y-3 rounded-xl border border-border bg-surface p-4">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">連結 Telegram</h2>
            <Chip active={telegramLinked} onClick={() => setTelegramLinked(!telegramLinked)}>
              {telegramLinked ? "已連結" : "未連結"}
            </Chip>
          </div>
          <p className="text-sm text-ink-muted">可與 Telegram bot 使用同一套個案資料。</p>
        </section>

        <section className="space-y-3">
          <h2 className="font-semibold">收藏</h2>
          {savedNumbers.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border bg-surface px-4 py-6 text-sm text-ink-muted">
              尚未收藏個案。在個案頁或名單按「收藏」，之後可以在這裡找回。
            </p>
          ) : (
            savedNumbers.map((number) => {
              const record = resolveCase(number, ownCases);
              const unavailable = !record || record.status !== "open";
              return (
                <div key={number} className="rounded-xl border border-border bg-surface p-3">
                  <p className="text-sm font-medium">{number}</p>
                  {unavailable ? (
                    <p className="mt-1 text-sm text-ink-muted">這個個案已不能公開瀏覽。</p>
                  ) : (
                    <Link href={`/cases/${number}`} className="mt-1 inline-block text-sm text-blue underline-offset-4 hover:underline">
                      查看詳情
                    </Link>
                  )}
                  <div className="mt-2">
                    <Button type="button" variant="secondary" onClick={() => toggleBookmark(number)}>
                      取消收藏
                    </Button>
                  </div>
                </div>
              );
            })
          )}
        </section>

        <section className="space-y-3">
          <h2 className="font-semibold">我的個案</h2>
          {ownCases.map((c) => (
            <div key={c.id} className="rounded-xl border border-border bg-surface p-3">
              <p className="text-sm font-medium">{caseNumber(c.id, c.kind)}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Link href={`/me/cases/${caseNumber(c.id, c.kind)}/edit`}>
                  <Button type="button" variant="secondary">修改</Button>
                </Link>
                <Button type="button" variant="secondary">暫時隱藏</Button>
                <Button type="button" variant="danger">關閉</Button>
              </div>
            </div>
          ))}
        </section>

        <Button type="button" variant="secondary" onClick={logout}>登出</Button>
      </div>

      <aside className="space-y-3">
        <div className="flex gap-2">
          <Chip active={preview === "card"} onClick={() => setPreview("card")}>卡片</Chip>
          <Chip active={preview === "page"} onClick={() => setPreview("page")}>個案頁</Chip>
        </div>
        {primary && preview === "card" && (
          <div className="rounded-xl border border-border bg-surface">
            <CaseCardContent caseRecord={primary} />
          </div>
        )}
        {primary && preview === "page" && (
          <p className="text-sm text-ink-muted">
            <Link href={`/cases/${caseNumber(primary.id, primary.kind)}`} className="underline">
              開啟個案頁預覽
            </Link>
          </p>
        )}
      </aside>
    </div>
  );
}
