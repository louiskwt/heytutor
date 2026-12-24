"use client";

import Link from "next/link";
import { useMockStore } from "@/lib/mock-store";
import { Button } from "@/components/ui";
import { DEMO_EMAIL } from "@/lib/texts";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="text-sm font-semibold text-ink-muted">{title}</h2>
      <ul className="space-y-1.5 text-sm">{children}</ul>
    </section>
  );
}

function Li({ href, label }: { href: string; label: string }) {
  return (
    <li>
      <Link href={href} className="text-ink underline-offset-4 hover:underline">
        {label}
      </Link>
    </li>
  );
}

export function MockIndexPage() {
  const { loggedIn, login, logout } = useMockStore();
  return (
    <div className="mx-auto max-w-2xl space-y-8 px-4 py-8 pb-24">
      <div className="space-y-3">
        <h1 className="text-2xl font-semibold">Mock 索引</h1>
        <p className="text-sm text-ink-muted">
          正式上線前刪除此頁。用下方按鈕切換登入狀態以測試配對流程。
        </p>
        <Button
          type="button"
          variant="secondary"
          onClick={() => (loggedIn ? logout() : login(DEMO_EMAIL))}
        >
          {loggedIn ? "切換為未登入" : "切換為已登入（demo）"}
        </Button>
      </div>

      <Section title="主頁與個案">
        <Li href="/" label="學生個案主頁" />
        <Li href="/tutors" label="導師主頁" />
        <Li href="/cases/S101" label="學生個案（開放）" />
        <Li href="/cases/T201" label="導師個案（開放）" />
        <Li href="/cases/S104" label="學生個案（已隱藏）" />
        <Li href="/cases/S105" label="學生個案（已配對）" />
      </Section>

      <Section title="帳戶">
        <Li href="/login" label="登入" />
        <Li href="/signup" label="註冊" />
        <Li href="/login?state=bad_creds" label="登入錯誤" />
        <Li href="/forgot-password" label="忘記密碼" />
        <Li href="/reset-password" label="重設密碼" />
        <Li href="/check-email" label="查收電郵" />
      </Section>

      <Section title="刊登">
        <Li href="/publish" label="刊登選擇" />
        <Li href="/publish/student" label="學生刊登表單" />
        <Li href="/publish/tutor" label="導師刊登表單" />
        <Li href="/publish/student?done=1" label="學生刊登成功" />
        <Li href="/me/cases/S301/edit" label="編輯示範個案（S301）" />
      </Section>

      <Section title="我的與申請">
        <Li href="/me" label="我的（需登入）" />
        <Li href="/me/applications" label="申請／配對" />
      </Section>
    </div>
  );
}