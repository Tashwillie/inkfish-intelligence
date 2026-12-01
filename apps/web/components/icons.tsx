import type { ReactNode } from "react";

type IconProps = {
  size?: number;
};

function Stroke({ size = 16, children }: IconProps & { children: ReactNode }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  );
}

export function IconDocument() {
  return (
    <Stroke size={34}>
      <path d="M6 3h8l4 4v14H6zM14 3v4h4M9 13h6M9 17h6" />
    </Stroke>
  );
}

export function IconSearch() {
  return (
    <Stroke size={34}>
      <path d="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14M20 20l-4-4" />
    </Stroke>
  );
}

export function IconTick() {
  return (
    <Stroke size={34}>
      <path d="M5 12l5 5 9-10" />
    </Stroke>
  );
}

export function IconChevron() {
  return (
    <Stroke size={14}>
      <path d="M6 9l6 6 6-6" />
    </Stroke>
  );
}
