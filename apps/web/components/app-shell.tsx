"use client";

import { useState, type ReactNode } from "react";
import { syncCreateDraft, syncGetDraft, syncUpdateDraft } from "../app/logs/sync-actions";
import { AiDock } from "./ai-dock";
import { BottomNav } from "./bottom-nav";
import { OfflineBanner } from "./sync-status";
import { OfflineProvider } from "./offline-provider";
import { SideNav } from "./side-nav";
import type { NavMode } from "./navigation";
import { TopBar } from "./top-bar";

const defaultSyncApi = {
  createDraft: syncCreateDraft,
  updateDraft: syncUpdateDraft,
  getDraft: syncGetDraft,
};

export function AppShell({
  crumbs,
  context,
  children,
  account,
  activeLabel,
  houseId,
  navMode = "provider",
}: {
  crumbs: readonly [string, string];
  context: string;
  children: ReactNode;
  account?: { name: string; role: string; initials: string; scope: string };
  activeLabel?: string;
  houseId?: string | null;
  navMode?: NavMode;
}) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <OfflineProvider {...(account ? { syncApi: defaultSyncApi } : {})}>
      <div className="flex min-h-screen pb-[4.5rem] min-[901px]:pb-0">
        {menuOpen ? (
          <button type="button" className="fixed inset-0 z-20 bg-ink-night/40 min-[901px]:hidden" aria-label="Close menu" onClick={() => setMenuOpen(false)} />
        ) : null}
        <div
          id="app-navigation"
          className={`${menuOpen ? "fixed z-30" : "hidden"} top-3 left-3 min-[901px]:sticky min-[901px]:top-0 min-[901px]:block min-[901px]:w-[264px] min-[901px]:shrink-0 min-[901px]:py-3 min-[901px]:pl-3`}
        >
          <SideNav mode={navMode} {...(account && activeLabel ? { activeLabel, scope: account.scope } : account ? { scope: account.scope } : {})} />
        </div>
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar crumbs={crumbs} menuOpen={menuOpen} onMenu={() => setMenuOpen((open) => !open)} {...(account ? { account } : {})} />
          {account ? <OfflineBanner /> : null}
          {children}
        </div>
        <div className="fixed right-5 bottom-[4.75rem] z-30 min-[901px]:bottom-5">
          <AiDock context={context} fixed={false} {...(account ? { waiting: 0 } : {})} />
        </div>
        <BottomNav {...(houseId ? { houseId } : {})} />
      </div>
    </OfflineProvider>
  );
}
