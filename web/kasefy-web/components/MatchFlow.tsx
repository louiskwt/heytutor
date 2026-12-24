"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useMockStore } from "@/lib/mock-store";
import { caseNumber } from "@/lib/format";
import type { CaseRecord } from "@/lib/types";
import { COPY, DEMO_EMAIL } from "@/lib/texts";
import { contactSchema } from "@/lib/schemas";
import { Button, FieldLabel, TextInput } from "./ui";

type Step = "auth" | "contact" | "pick" | "confirm" | "done";

export function MatchFlow({
  target,
  onClose,
}: {
  target: CaseRecord;
  onClose: () => void;
}) {
  const router = useRouter();
  const {
    loggedIn,
    login,
    contact,
    saveContact,
    ownCases,
    sendApplication,
    pendingReturn,
    setPendingReturn,
  } = useMockStore();
  const [step, setStep] = useState<Step>(loggedIn ? (contact ? "pick" : "contact") : "auth");
  const [phone, setPhone] = useState(contact?.phone ?? "");
  const [whatsapp, setWhatsapp] = useState(contact?.phoneIsWhatsapp ?? false);
  const [wechat, setWechat] = useState(contact?.wechat ?? "");
  const [error, setError] = useState<string | null>(null);
  const [selectedOwnId, setSelectedOwnId] = useState<number | null>(null);

  const neededKind = target.kind === "student" ? "tutor" : "student";
  const openOwn = useMemo(
    () => ownCases.filter((c) => c.kind === neededKind && c.status === "open"),
    [neededKind, ownCases],
  );

  const number = caseNumber(target.id, target.kind);

  function goLogin() {
    setPendingReturn(pendingReturn ?? `/cases/${number}`);
    router.push(`/login?return=${encodeURIComponent(`/cases/${number}`)}&reason=${encodeURIComponent(`登入後即可向 ${number} 提出配對`)}`);
    onClose();
  }

  function saveContactStep() {
    const parsed = contactSchema.safeParse({
      phone,
      phoneIsWhatsapp: whatsapp,
      wechat: wechat || undefined,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "輸入無效。");
      return;
    }
    saveContact(parsed.data);
    setError(null);
    if (openOwn.length === 0) {
      router.push(`/publish/${neededKind}?return=/cases/${number}`);
      onClose();
      return;
    }
    if (openOwn.length === 1) {
      setSelectedOwnId(openOwn[0]!.id);
      setStep("confirm");
      return;
    }
    setStep("pick");
  }

  function confirmSend() {
    const ownId = selectedOwnId ?? openOwn[0]?.id;
    if (!ownId) return;
    sendApplication(ownId, target.id);
    setStep("done");
  }

  return (
    <MotionOverlay onClose={onClose}>
      <MotionPanel>
        <MotionPanelHeader title={`向 ${number} 配對`} onClose={onClose} />
        {step === "auth" && (
          <MotionStack>
            <p className="text-sm text-ink-muted">登入後即可送出配對申請。</p>
            <Button type="button" onClick={goLogin}>
              登入或註冊
            </Button>
          </MotionStack>
        )}
        {step === "contact" && (
          <MotionStack>
            <p className="text-sm text-ink-muted">{COPY.needContact}</p>
            <FieldLabel htmlFor="phone">電話號碼</FieldLabel>
            <TextInput id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <MotionRow className="flex gap-2">
              <Button
                type="button"
                variant={whatsapp ? "primary" : "secondary"}
                onClick={() => setWhatsapp(true)}
              >
                可用 WhatsApp
              </Button>
              <Button
                type="button"
                variant={!whatsapp ? "primary" : "secondary"}
                onClick={() => setWhatsapp(false)}
              >
                不使用
              </Button>
            </MotionRow>
            <FieldLabel htmlFor="wechat" optional>
              微信
            </FieldLabel>
            <TextInput id="wechat" value={wechat} onChange={(e) => setWechat(e.target.value)} />
            {error && <p className="text-sm text-danger">{error}</p>}
            <Button type="button" onClick={saveContactStep}>
              繼續
            </Button>
          </MotionStack>
        )}
        {step === "pick" && (
          <MotionStack>
            <p className="text-sm text-ink-muted">請選擇要用來申請的個案。</p>
            {openOwn.map((c) => (
              <button
                key={c.id}
                type="button"
                className="rounded-lg border border-border bg-surface p-3 text-left hover:border-ink/30"
                onClick={() => {
                  setSelectedOwnId(c.id);
                  setStep("confirm");
                }}
              >
                {caseNumber(c.id, c.kind)} — {c.subjects.map((s) => s.subject).join("、")}
              </button>
            ))}
          </MotionStack>
        )}
        {step === "confirm" && (
          <MotionStack>
            <p className="text-sm">
              確定要向 <strong>{number}</strong> 提出配對？
            </p>
            <Button type="button" variant="match" onClick={confirmSend}>
              {COPY.match}
            </Button>
          </MotionStack>
        )}
        {step === "done" && (
          <MotionStack>
            <p className="text-sm text-teal-ink">{COPY.applySent}</p>
            <Button type="button" onClick={onClose}>
              完成
            </Button>
          </MotionStack>
        )}
        {loggedIn && step === "auth" && (
          <Button
            type="button"
            className="mt-4"
            onClick={() => {
              login(DEMO_EMAIL);
              setStep(contact ? "pick" : "contact");
            }}
          >
            示範：快速登入
          </Button>
        )}
      </MotionPanel>
    </MotionOverlay>
  );
}

// JSX uses PascalCase helpers above; closers below are plain divs.

function MotionOverlay({
  children,
  onClose,
}: {
  children: React.ReactNode;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-4">
      <button type="button" className="absolute inset-0 bg-ink/35" aria-label="關閉" onClick={onClose} />
      {children}
    </div>
  );
}

function MotionPanel({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative z-10 w-full max-w-md rounded-t-2xl border border-border bg-surface p-5 shadow-lg md:rounded-2xl">
      {children}
    </div>
  );
}

function MotionPanelHeader({
  title,
  onClose,
}: {
  title: string;
  onClose: () => void;
}) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      <Button variant="ghost" type="button" onClick={onClose}>
        關閉
      </Button>
    </div>
  );
}

function MotionStack({ children }: { children: React.ReactNode }) {
  return <div className="space-y-3">{children}</div>;
}

function MotionRow({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={className}>{children}</div>;
}