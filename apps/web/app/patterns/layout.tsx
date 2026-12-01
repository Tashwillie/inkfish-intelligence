"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { AppShell } from "../../components/app-shell";

const pages: Record<string, { crumbs: readonly [string, string]; context: string }> = {
  "/patterns/states": { crumbs: ["Design system", "States"], context: "States" },
  "/patterns/shell": { crumbs: ["Design system", "Shell"], context: "Shell" },
  "/patterns/charts": { crumbs: ["Design system", "Charts"], context: "Charts" },
  "/patterns/offline": { crumbs: ["Design system", "Offline"], context: "Offline" },
};

export default function PatternsLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const page = pages[pathname] ?? { crumbs: ["Design system", "Page"] as const, context: "This page" };

  return (
    <AppShell crumbs={page.crumbs} context={page.context}>
      {children}
    </AppShell>
  );
}
