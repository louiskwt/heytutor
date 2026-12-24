"use client";

import type { ReactNode } from "react";
import { MockStoreProvider } from "@/lib/mock-store";
import { SessionProvider } from "@/lib/session";

export function Providers({ children }: { children: ReactNode }) {
  return (
    <SessionProvider>
      <MockStoreProvider>{children}</MockStoreProvider>
    </SessionProvider>
  );
}
