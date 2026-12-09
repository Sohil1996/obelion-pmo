"use client";

import type { ReactNode } from "react";
import { StoreProvider, useStore } from "@/lib/store";
import { ThemeProvider } from "@/lib/theme";
import { AppShell } from "@/components/shell";

/**
 * The prototype keeps its data in the browser and every screen depends on
 * today's date, so screens render only after the saved data has loaded.
 * This keeps server and browser output identical (no hydration mismatch).
 */
function Gate({ children }: { children: ReactNode }) {
  const { ready } = useStore();
  if (!ready) {
    return (
      <div className="flex min-h-dvh">
        <div className="hidden w-60 shrink-0 border-r border-line bg-side lg:block" />
        <div className="flex-1" aria-busy="true" aria-label="Loading" />
      </div>
    );
  }
  return <AppShell>{children}</AppShell>;
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <StoreProvider>
        <Gate>{children}</Gate>
      </StoreProvider>
    </ThemeProvider>
  );
}
