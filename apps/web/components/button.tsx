import type { ButtonHTMLAttributes, ReactNode } from "react";
import Link from "next/link";

type Variant = "default" | "primary" | "dark";
type Size = "default" | "small";

type Shared = {
  variant?: Variant;
  size?: Size;
  children: ReactNode;
};

type ButtonProps = Shared & Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> & { href?: undefined };
type LinkProps = Shared & { href: string; prefetch?: boolean };

const variantClass: Record<Variant, string> = {
  default:
    "border-[var(--glass-button-border)] bg-[var(--glass-button)] text-ink-deep backdrop-blur-[12px]",
  primary: "border-ink-orange bg-ink-orange font-bold text-ink-deep",
  dark: "border-ink-teal bg-ink-teal text-white",
};

const sizeClass: Record<Size, string> = {
  default: "min-h-10 px-4 max-[900px]:min-h-11",
  small: "min-h-8 px-3 text-[length:var(--text-small)] max-[900px]:min-h-10",
};

function classes(variant: Variant, size: Size) {
  return [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-flat border font-[inherit] font-semibold transition-[background-color,border-color] duration-150",
    variantClass[variant],
    sizeClass[size],
  ].join(" ");
}

export function Button(props: ButtonProps | LinkProps) {
  const variant = props.variant ?? "default";
  const size = props.size ?? "default";
  const className = classes(variant, size);
  const surface = variant === "dark" ? ({ "data-surface": "dark" } as const) : {};

  if (props.href) {
    const prefetch = props.prefetch;
    return (
      <Link
        href={props.href}
        className={className}
        {...surface}
        {...(prefetch === undefined ? {} : { prefetch })}
      >
        {props.children}
      </Link>
    );
  }

  const { variant: _variant, size: _size, href: _href, children, ...rest } = props;
  return (
    <button type="button" className={className} {...surface} {...rest}>
      {children}
    </button>
  );
}
