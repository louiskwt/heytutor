"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, FieldLabel, TextInput } from "@/components/ui";
import { siteUrl } from "@/lib/site-url";
import { COPY } from "@/lib/texts";
import { createClient } from "@/utils/supabase/client";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);

  async function submit() {
    setPending(true);
    const supabase = createClient();
    await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${siteUrl()}/auth/callback?next=${encodeURIComponent("/reset-password")}`,
    });
    setPending(false);
    router.push("/check-email?reset=1");
  }

  return (
    <div className="mx-auto max-w-sm space-y-4 px-4 py-8">
      <h1 className="text-2xl font-semibold text-ink">{COPY.forgotPassword}</h1>
      <p className="text-sm text-ink-muted">如果該電郵已註冊，我們會送出重設連結。</p>
      <FieldLabel htmlFor="email">{COPY.email}</FieldLabel>
      <TextInput id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <Button type="button" className="w-full" disabled={pending} onClick={submit}>
        送出
      </Button>
      <Link href="/login" className="block text-center text-sm text-ink-muted">
        返回登入
      </Link>
    </div>
  );
}
