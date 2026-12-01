"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// T-034. NFR-9. Phone / tablet-portrait tab bar (U5, U6, S4, S5).

type Tab = { href: string; label: string; match: (path: string) => boolean };

const shiftTabs: readonly Tab[] = [
  { href: "/shift", label: "Shift", match: (path) => path === "/shift" || path.startsWith("/handover") },
  { href: "/logs", label: "Logs", match: (path) => path.startsWith("/logs") },
  { href: "/young-people", label: "Young people", match: (path) => path.startsWith("/young-people") },
  { href: "/tasks", label: "Tasks", match: (path) => path.startsWith("/tasks") },
];

export function BottomNav({ houseId }: { houseId?: string | null }) {
  const pathname = usePathname() ?? "/";
  const onHouse = pathname.startsWith("/homes/");
  const houseHref = houseId ? `/homes/${houseId}` : "/homes";

  const tabs: readonly Tab[] = onHouse
    ? [
        { href: houseHref, label: "House", match: (path) => path.startsWith("/homes") },
        { href: "/young-people", label: "Young people", match: (path) => path.startsWith("/young-people") },
        { href: "/logs", label: "Logs", match: (path) => path.startsWith("/logs") },
        { href: "/tasks", label: "Tasks", match: (path) => path.startsWith("/tasks") },
      ]
    : shiftTabs;

  return (
    <nav
      aria-label="Primary"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--glass-card-border)] bg-[var(--glass-topbar)] px-2 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-card backdrop-blur-[22px] min-[901px]:hidden"
    >
      <ul className="m-0 grid list-none grid-cols-4 gap-1 p-0">
        {tabs.map((tab) => {
          const active = tab.match(pathname);
          return (
            <li key={tab.href}>
              <Link
                href={tab.href}
                className={`flex min-h-11 flex-col items-center justify-center rounded-flat px-1 text-[length:var(--text-chip)] font-semibold no-underline ${
                  active ? "bg-ink-teal text-white" : "text-ink-deep"
                }`}
                aria-current={active ? "page" : undefined}
              >
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
