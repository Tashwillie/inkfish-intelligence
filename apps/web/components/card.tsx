import type { ReactNode } from "react";

export function Card({
  title,
  actions,
  children,
  bodyClassName = "",
  tone = "light",
  flush = false,
  id,
}: {
  title: string;
  actions?: ReactNode;
  children: ReactNode;
  bodyClassName?: string;
  tone?: "light" | "dark";
  flush?: boolean;
  id?: string;
}) {
  return (
    <section
      id={id}
      className={tone === "dark" ? "surface-card-dark flex flex-col" : "surface-card flex flex-col"}
    >
      <header className="flex items-center gap-2.5 border-b border-[var(--hairline)] px-[18px] py-[14px]">
        <h2 className="m-0 text-[length:var(--text-h2)] leading-[var(--lh-h2)] font-bold tracking-[-0.005em]">
          {title}
        </h2>
        {actions ? <div className="ml-auto flex gap-1.5">{actions}</div> : null}
      </header>
      {flush ? (
        children
      ) : (
        <div className={`flex flex-col gap-3 px-[18px] py-4 ${bodyClassName}`}>{children}</div>
      )}
    </section>
  );
}
