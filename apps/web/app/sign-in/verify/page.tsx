import { BrandMark } from "../../../components/brand-mark";
import { identityMode } from "../../../lib/identity";
import { VerifyForm } from "./verify-form";

export const metadata = { title: "Two-step verification · Inkfish Intelligence" };

export default function VerifyPage() {
  const mode = identityMode();

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-[var(--ground-0)] p-11">
      <a href="/sign-in" className="no-underline">
        <BrandMark tone="on-light" />
      </a>
      <div className="surface-card w-full max-w-[440px] p-[26px]">
        {mode === "stub" ? (
          <VerifyForm localHint />
        ) : (
          <p className="m-0">Two-step verification is handled by the identity provider.</p>
        )}
      </div>
    </main>
  );
}
