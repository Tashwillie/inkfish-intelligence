"use client";

import { useEffect, useRef } from "react";
import { demoSession } from "./demo-session";
import { NavIcon } from "./nav-icon";
import { SyncStatus } from "./sync-status";

const iconButton =
  "relative flex size-9 items-center justify-center rounded-full border border-white/90 bg-white/55 text-ink-deep";

export function TopBar({
  crumbs,
  menuOpen,
  onMenu,
  account,
}: {
  crumbs: readonly [string, string];
  menuOpen: boolean;
  onMenu: () => void;
  account?: { name: string; role: string; initials: string };
}) {
  const search = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        search.current?.focus();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <header className="mx-3 mt-3 flex h-14 items-center gap-3.5 rounded-flat border border-[var(--glass-card-border)] bg-[var(--glass-topbar)] px-3 shadow-card backdrop-blur-[22px] min-[901px]:mx-7 min-[901px]:px-[18px]">
      <button
        type="button"
        className="inline-flex size-9 max-[900px]:size-11 items-center justify-center rounded-flat border border-[var(--glass-button-border)] bg-[var(--glass-button)] min-[901px]:hidden"
        aria-expanded={menuOpen}
        aria-controls="app-navigation"
        onClick={onMenu}
      >
        <span className="sr-only">{menuOpen ? "Close menu" : "Open menu"}</span>
        <NavIcon d="M4 7h16M4 12h16M4 17h16" />
      </button>
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 font-semibold whitespace-nowrap text-ink-slate">
        <span>{crumbs[0]}</span>
        <span aria-hidden="true">/</span>
        <span className="text-ink-deep">{crumbs[1]}</span>
      </nav>
      <label className="ml-auto flex h-9 max-w-[520px] min-w-0 flex-1 items-center gap-2.5 rounded-flat border border-[var(--hairline-strong)] bg-white/55 px-3.5 text-ink-slate">
        <NavIcon d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M20 20l-4-4" />
        <span className="sr-only">Search</span>
        <input
          ref={search}
          type="search"
          placeholder="Search records, people, policies, or ask Inkfish AI"
          className="min-w-0 flex-1 border-0 bg-transparent font-[inherit] text-ink-deep outline-none"
        />
        <kbd className="hidden border border-[var(--hairline-strong)] bg-white/70 px-1.5 py-px text-[length:var(--text-label)] font-bold min-[901px]:inline">
          Ctrl K
        </kbd>
      </label>
      <SyncStatus />
      <button
        type="button"
        className={iconButton}
        aria-label={account ? "Notifications" : `Notifications, ${demoSession.notifications} new`}
      >
        <NavIcon d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20h4" />
        {account ? null : (
          <span className="absolute -top-1.5 -right-1.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-flat bg-ink-orange px-0.5 text-[length:var(--text-chip)] font-bold text-ink-deep">
            {demoSession.notifications}
          </span>
        )}
      </button>
      <button type="button" className={iconButton} aria-label="Help">
        <NavIcon d="M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 1-1 1.7M12 17h.01" />
      </button>
      <a href="/profile" className="hidden items-center gap-2 text-ink-deep no-underline min-[901px]:flex">
        <span className="flex size-[34px] items-center justify-center rounded-full bg-ink-teal text-[length:var(--text-small)] font-bold text-white">
          {account?.initials ?? demoSession.initials}
        </span>
        <span className="leading-tight">
          <span className="block font-bold">{account?.name ?? demoSession.user}</span>
          <span className="block text-[length:var(--text-small)] text-ink-slate">{account?.role ?? demoSession.role}</span>
        </span>
      </a>
    </header>
  );
}
