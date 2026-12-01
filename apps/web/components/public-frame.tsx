import type { ReactNode } from "react";

const links = [
  ["Product", "/product"],
  ["Inkfish AI", "/ai-assistant"],
  ["Commissioners", "/commissioners"],
  ["Pricing", "/pricing"],
  ["Trust", "/trust"],
  ["About", "/about"],
] as const;

export function PublicFrame({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-screen max-w-3xl flex-col gap-8 px-6 py-8">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <a href="/" className="font-bold text-ink-deep">
          Inkfish Intelligence
        </a>
        <nav aria-label="Public" className="flex flex-wrap gap-3">
          {links.map(([label, href]) => (
            <a key={href} href={href}>
              {label}
            </a>
          ))}
          <a href="/demo">Book a demo</a>
          <a href="/sign-in">Sign in</a>
        </nav>
      </header>
      <main className="flex flex-col gap-4">
        <h1 className="text-ink-deep">{title}</h1>
        {children}
      </main>
      <footer className="mt-auto flex flex-col gap-2 text-ink-slate">
        <p className="m-0">UK only. AI drafts. People decide.</p>
        <a href="/legal">Legal</a>
      </footer>
    </div>
  );
}
