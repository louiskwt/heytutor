"use client";

import { useRouter } from "next/navigation";
import { Suspense, useState } from "react";
import { Button, FieldLabel, TextInput } from "@/components/ui";
import { COPY } from "@/lib/texts";
import { createClient } from "@/utils/supabase/client";

function ResetInner() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);

  async function save() {
    if (password.length < 8) {
      setMessage("密碼至少需要 8 個字元。");
      return;
    }
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setMessage(error.message);
      return;
    }
    router.push("/login");
  }

  return (
    <div className="mx-auto max-w-sm space-y-4 px-4 py-8">
      <h1 className="text-2xl font-semibold text-ink">{COPY.resetTitle}</h1>
      <FieldLabel htmlFor="password">{COPY.password}</FieldLabel>
      <TextInput
        id="password"
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
      />
      {message && <p className="text-sm text-danger">{message}</p>}
      <Button type="button" className="w-full" onClick={save}>
        {COPY.savePassword}
      </Button>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense>
      <ResetInner />
    </Suspense>
  );
}
