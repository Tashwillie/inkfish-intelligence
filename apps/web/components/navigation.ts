export type NavMode = "provider" | "platform" | "commissioner";

export type NavItem = {
  label: string;
  href?: string;
  icon: string;
};

export type NavGroup = {
  label: string;
  items: readonly NavItem[];
};

const grid = "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z";
const homes = "M4 21V5h10v16M14 10h6v11M8 9h2M8 13h2M8 17h2";
const house = "M3 11l9-7 9 7v9H3zM9 20v-6h6v6";
const tray = "M3 13l3-8h12l3 8v6H3zM3 13h5l1 3h6l1-3h5";
const clock = "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M12 7v5l3 2";
const swap = "M4 8h14l-3-3M20 16H6l3 3";
const bell = "M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20h4";
const people =
  "M16 19v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6M21 19v-1a4 4 0 0 0-3-3.9M16 4.1a3 3 0 0 1 0 5.8";
const doc = "M6 3h8l4 4v14H6zM14 3v4h4M9 13h6M9 17h6";
const alert = "M12 4l9 16H3zM12 10v4M12 17h.01";
const pill = "M4.5 12.5l8-8a4.9 4.9 0 0 1 7 7l-8 8a4.9 4.9 0 0 1-7-7zM8.5 8.5l7 7";
const heart = "M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z";
const chat = "M4 5h16v11H9l-5 4z";
const shield = "M12 3l8 3v6c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V6z";
const check = "M4 5h16v15H4zM8 12l3 3 5-6";
const list = "M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01";
const book = "M5 4h13v16H5zM9 4v16";
const layers = "M12 3l9 5-9 5-9-5zM3 13l9 5 9-5";
const diamond = "M12 3l9 9-9 9-9-9zM12 9l3 3-3 3-3-3z";
const calendar = "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5";
const lock = "M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3";
const cap = "M2 9l10-5 10 5-10 5zM6 11v5c3 2.5 9 2.5 12 0v-5";
const folder = "M3 6h7l2 2h9v11H3z";
const chart = "M4 20V4M4 20h16M8 16v-5M12 16V8M16 16v-8";
const gear =
  "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6M4 12h2M18 12h2M12 4v2M12 18v2M6.3 6.3l1.4 1.4M16.3 16.3l1.4 1.4M6.3 17.7l1.4-1.4M16.3 7.7l1.4-1.4";

export const navigation: Record<NavMode, { scopeLabel: string; groups: readonly NavGroup[] }> = {
  provider: {
    scopeLabel: "Home",
    groups: [
      {
        label: "Overview",
        items: [
          { label: "Group overview", icon: grid, href: "/group" },
          { label: "Homes", icon: homes, href: "/homes" },
          { label: "House dashboard", icon: house },
          { label: "Placements & referrals", icon: tray },
        ],
      },
      {
        label: "My work",
        items: [
          { label: "My shift", icon: clock, href: "/shift" },
          { label: "Handover", icon: swap, href: "/handover" },
          { label: "Tasks & alerts", icon: bell, href: "/tasks" },
          { label: "My learning", icon: cap, href: "/learning" },
          { label: "Profile", icon: lock, href: "/profile" },
        ],
      },
      {
        label: "Care",
        items: [
          { label: "Young people", icon: people, href: "/young-people" },
          { label: "Daily logs", icon: doc, href: "/logs" },
          { label: "Incidents", icon: alert, href: "/incidents" },
          { label: "Medication", icon: pill, href: "/medication" },
          { label: "Health & education", icon: heart, href: "/health-education" },
          { label: "Family time & key work", icon: chat, href: "/key-work" },
          { label: "Safeguarding", icon: shield, href: "/safeguarding" },
        ],
      },
      {
        label: "Quality",
        items: [
          { label: "Ofsted readiness", icon: check, href: "/quality" },
          { label: "Actions", icon: list, href: "/actions" },
          { label: "Reg 44 & 45", icon: book, href: "/quality/reg44" },
          { label: "AI drafts", icon: layers, href: "/ai/drafts" },
          { label: "Ask Inkfish AI", icon: diamond, href: "/ai" },
        ],
      },
      {
        label: "People",
        items: [
          { label: "Staff", icon: people, href: "/staff" },
          { label: "Rota", icon: calendar, href: "/rota" },
          { label: "Supervision", icon: chat, href: "/supervision" },
          { label: "Safer recruitment", icon: lock },
          { label: "Courses", icon: cap, href: "/learning/courses" },
          { label: "Training matrix", icon: cap, href: "/learning/matrix" },
          { label: "Policies", icon: folder },
        ],
      },
      {
        label: "Admin",
        items: [
          { label: "Evidence packs", icon: folder, href: "/evidence-packs" },
          { label: "Reports", icon: chart, href: "/admin/reports" },
          { label: "Data import", icon: folder, href: "/admin/import" },
          { label: "Users & roles", icon: gear, href: "/admin/users" },
          { label: "Integrations", icon: gear, href: "/admin/integrations" },
          { label: "Audit log", icon: folder, href: "/admin/audit" },
          { label: "Settings", icon: gear, href: "/admin/settings" },
          { label: "Agreements", icon: folder, href: "/portal/agreements" },
          { label: "Requests", icon: tray, href: "/portal/requests" },
        ],
      },
    ],
  },
  platform: {
    scopeLabel: "Console",
    groups: [
      {
        label: "Platform",
        items: [
          { label: "Overview", icon: grid },
          { label: "Tenants", icon: homes },
          { label: "Onboarding", icon: check },
          { label: "Billing & plans", icon: chart },
        ],
      },
      {
        label: "Product",
        items: [
          { label: "Frameworks & rules", icon: book },
          { label: "Health & AI quality", icon: diamond },
          { label: "Support & break-glass", icon: gear },
        ],
      },
    ],
  },
  commissioner: {
    scopeLabel: "Authority",
    groups: [
      {
        label: "Commissioner portal",
        items: [
          { label: "Overview", icon: grid, href: "/portal" },
          { label: "Children placed", icon: people, href: "/portal" },
          { label: "Referrals & requests", icon: tray, href: "/portal/requests" },
          { label: "Agreements & access", icon: folder, href: "/portal/agreements" },
        ],
      },
    ],
  },
};

export function scopeName(mode: NavMode, session: { home: string; authority: string }) {
  if (mode === "platform") return "Inkfish Intelligence";
  if (mode === "commissioner") return session.authority;
  return session.home;
}
