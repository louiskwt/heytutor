"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { caseNumber } from "@/lib/format";
import { rpcErrorMessage, toCaseRecord, toContact, type ProfileRow } from "@/lib/mappers";
import { contactSchema } from "@/lib/schemas";
import { useSession } from "@/lib/session";
import { COPY } from "@/lib/texts";
import type { CaseRecord } from "@/lib/types";
import { createClient } from "@/utils/supabase/client";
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
  const { user } = useSession();
  const [ownCases, setOwnCases] = useState<CaseRecord[]>([]);
  const [step, setStep] = useState<Step>("contact");
  const currentStep = user ? step : "auth";
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState(false);
  const [wechat, setWechat] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [selectedOwnId, setSelectedOwnId] = useState<number | null>(null);

  const neededKind = target.kind === "student" ? "tutor" : "student";
  const openOwn = useMemo(
    () => ownCases.filter((c) => c.kind === neededKind && c.status === "open"),
    [neededKind, ownCases],
  );
  const number = caseNumber(target.id, target.kind);

  useEffect(() => {
    if (!user) return;
    const supabase = createClient();
    Promise.all([supabase.rpc("get_my_profile"), supabase.rpc("list_my_cases")]).then(
      ([profileResult, casesResult]) => {
        const nextContact = toContact(profileResult.data as ProfileRow | null);
        setPhone(nextContact?.phone ?? "");
        setWhatsapp(nextContact?.phoneIsWhatsapp ?? false);
        setWechat(nextContact?.wechat ?? "");
        setOwnCases(((casesResult.data as Record<string, unknown>[]) ?? []).map(toCaseRecord));
        setStep(nextContact ? "pick" : "contact");
      },
    );
  }, [user]);

  function goLogin() {
    router.push(
      `/login?return=${encodeURIComponent(`/cases/${number}`)}&reason=${encodeURIComponent(`登入後即可向 ${number} 提出配對`)}`,
    );
    onClose();
  }

  async function saveContactStep() {
    const parsed = contactSchema.safeParse({
      phone,
      phoneIsWhatsapp: whatsapp,
      wechat: wechat || undefined,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "輸入無效。");
      return;
    }
    const supabase = createClient();
    const { error: saveError } = await supabase.rpc("update_my_contact", {
      p_phone: parsed.data.phone,
      p_phone_is_whatsapp: parsed.data.phoneIsWhatsapp,
      p_wechat: parsed.data.wechat ?? null,
    });
    if (saveError) {
      setError(rpcErrorMessage(saveError));
      return;
    }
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

  async function confirmSend() {
    const own = ownCases.find((item) => item.id === (selectedOwnId ?? openOwn[0]?.id));
    if (!own) return;
    const supabase = createClient();
    const { error: applyError } = await supabase.rpc("apply_to_case", {
      p_applicant_number: caseNumber(own.id, own.kind),
      p_target_number: number,
    });
    if (applyError) {
      setError(rpcErrorMessage(applyError));
      return;
    }
    setStep("done");
  }

  return (
    <MotionOverlay onClose={onClose}>
      <MotionPanel>
        <MotionPanelHeader title={`向 ${number} 配對`} onClose={onClose} />
        {currentStep === "auth" && (
          <MotionStack>
            <p className="text-sm text-ink-muted">登入後即可送出配對申請。</p>
            <Button type="button" onClick={goLogin}>
              登入或註冊
            </Button>
          </MotionStack>
        )}
        {currentStep === "contact" && (
          <MotionStack>
            <p className="text-sm text-ink-muted">{COPY.needContact}</p>
            <FieldLabel htmlFor="phone">電話號碼</FieldLabel>
            <TextInput id="phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
            <MotionRow className="flex gap-2">
              <Button type="button" variant={whatsapp ? "primary" : "secondary"} onClick={() => setWhatsapp(true)}>
                可用 WhatsApp
              </Button>
              <Button type="button" variant={!whatsapp ? "primary" : "secondary"} onClick={() => setWhatsapp(false)}>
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
        {currentStep === "pick" && (
          <MotionStack>
            <p className="text-sm text-ink-muted">請選擇要用來申請的個案。</p>
            {openOwn.length === 0 ? (
              <Button
                type="button"
                onClick={() => {
                  router.push(`/publish/${neededKind}?return=/cases/${number}`);
                  onClose();
                }}
              >
                先刊登{neededKind === "tutor" ? "導師" : "學生"}個案
              </Button>
            ) : (
              openOwn.map((c) => (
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
              ))
            )}
          </MotionStack>
        )}
        {currentStep === "confirm" && (
          <MotionStack>
            <p className="text-sm">
              確定要向 <strong>{number}</strong> 提出配對？
            </p>
            {error && <p className="text-sm text-danger">{error}</p>}
            <Button type="button" variant="match" onClick={confirmSend}>
              {COPY.match}
            </Button>
          </MotionStack>
        )}
        {currentStep === "done" && (
          <MotionStack>
            <p className="text-sm text-teal-ink">{COPY.applySent}</p>
            <Button type="button" onClick={onClose}>
              完成
            </Button>
          </MotionStack>
        )}
      </MotionPanel>
    </MotionOverlay>
  );
}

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
