import Link from "next/link";

const tabs = [
  { key: "record", label: "Chronology", path: "" },
  { key: "plans", label: "Care plan", path: "/plans" },
  { key: "risk", label: "Risk", path: "/risk" },
] as const;

export function PersonTabs({
  childId,
  active,
}: {
  childId: string;
  active: (typeof tabs)[number]["key"];
}) {
  return (
    <nav aria-label="Sections" className="flex flex-wrap gap-6 border-b border-[var(--glass-card-border)]">
      {tabs.map((tab) => {
        const href = `/young-people/${childId}${tab.path}`;
        const on = tab.key === active;
        return (
          <Link
            key={tab.key}
            href={href}
            className={`-mb-px border-b-2 py-2.5 text-[length:var(--text-small)] font-semibold no-underline ${
              on
                ? "border-ink-orange text-ink-deep"
                : "border-transparent text-ink-slate hover:text-ink-deep"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
