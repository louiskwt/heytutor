"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { Suspense, useState } from "react";
import { Button, FieldLabel, TextInput } from "@/components/ui";
import { COPY, ERROR_CODES } from "@/lib/texts";

function ResetInner() {
  const params = useSearchParams();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const expired = params.get("state") === "expired";
  return (
    <div className="mx-auto max-w-sm space-y-4 px-4 py-8">
      <h1 className="text-2xl font-semibold text-ink">{COPY.resetTitle}</h1>
      {expired ? (
        <p className="text-sm text-danger">{ERROR_CODES.reset_expired}</p>
      ) : (
        <>
          <FieldLabel htmlFor="password">{COPY.password}</FieldLabel>
          <TextInput id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <Button type="button" className="w-full" onClick={() => router.push("/login")}>{COPY.savePassword}</Button>
        </>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return <Suspense><ResetInner /></Suspense>;
}
