import mark from "../../../design/assets/mark-orange.png";
import word from "../../../design/assets/word-light.png";
import { demoSession } from "./demo-session";
import { NavIcon } from "./nav-icon";
import { navigation, scopeName, type NavMode } from "./navigation";

const itemClass =
  "flex min-h-[29px] items-center gap-2.5 rounded-flat px-2.5 text-[length:var(--text-body)] font-semibold no-underline";

export function SideNav({
  mode,
  activeLabel,
  scope,
}: {
  mode: NavMode;
  activeLabel?: string;
  scope?: string;
}) {
  const nav = navigation[mode];
  const scopeText = scope ?? scopeName(mode, demoSession);

  return (
    <nav aria-label="Main" className="surface-nav flex w-[248px] flex-col gap-[11px] px-3 py-4 text-[var(--ink-pale)]" data-surface="dark">
      <a href="/" aria-label="Inkfish Intelligence home" className="flex items-center gap-2.5 px-2 no-underline">
        <img src={mark.src} alt="" height={34} width={34} className="h-[34px] w-auto" />
        <span className="flex flex-col gap-[3px]">
          <img src={word.src} alt="" height={17} className="h-[17px] w-auto self-start" />
          <span className="text-[length:var(--text-label)] font-bold tracking-[0.18em] text-ink-orange">INTELLIGENCE</span>
        </span>
      </a>
      <div className="flex items-center gap-2.5 rounded-flat border border-white/20 bg-white/8 px-3 py-[9px] text-white">
        <span className="min-w-0 flex-1">
          <span className="block text-[length:var(--text-label)] font-bold tracking-[0.1em] text-ink-mist uppercase">
            {nav.scopeLabel}
          </span>
          <span className="block text-[length:var(--text-body)] font-bold">{scopeText}</span>
        </span>
        <NavIcon d="M6 9l6 6 6-6" size={14} />
      </div>
      <div className="flex flex-col gap-[11px]">
        {nav.groups.map((group) => (
          <div key={group.label} className="flex flex-col gap-px">
            <div className="px-2.5 pb-[3px] text-[length:var(--text-label)] font-bold tracking-[0.14em] text-ink-mist uppercase">
              {group.label}
            </div>
            {group.items.map((item) => {
              const active = item.label === activeLabel;
              const className = `${itemClass} ${active ? "bg-[var(--glass-nav-active)] text-white shadow-[inset_3px_0_0_var(--ink-orange)]" : "text-[var(--ink-line)]"}`;
              const body = (
                <>
                  <NavIcon d={item.icon} />
                  <span>{item.label}</span>
                </>
              );
              if (item.href) {
                return (
                  <a key={item.label} href={item.href} className={className} {...(active ? { "aria-current": "page" as const } : {})}>
                    {body}
                  </a>
                );
              }
              return (
                <span key={item.label} className={className} {...(active ? { "aria-current": "page" as const } : {})}>
                  {body}
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex items-center gap-2 border-t border-white/16 pt-2.5 text-[length:var(--text-small)] text-ink-mist">
        <NavIcon d="M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3" size={14} />
        <span>UK data · AI drafts, people decide</span>
      </div>
    </nav>
  );
}
