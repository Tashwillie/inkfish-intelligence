import { BrandMark } from "../../components/brand-mark";
import { identityMode } from "../../lib/identity";
import { SignInForm } from "./sign-in-form";

export const metadata = { title: "Sign in · Inkfish Intelligence" };

const signInErrors: Record<string, string> = {
  state: "Sign-in could not be confirmed. Try again.",
  mfa: "Two-step verification is required.",
  unknown: "This account is not set up yet.",
  failed: "Sign-in was not completed.",
  unavailable: "Sign-in is not available.",
};

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const params = await searchParams;
  const unavailable = identityMode() === "unavailable";
  const banner = params.error ? signInErrors[params.error] : undefined;

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="flex flex-col justify-between gap-8 bg-ink-teal p-11 text-[var(--ink-pale)]" data-surface="dark">
        <a href="/" className="no-underline">
          <BrandMark tone="on-dark" />
        </a>
        <div className="flex max-w-[500px] flex-col gap-4">
          <h1 className="m-0 text-[length:var(--text-display-2)] leading-none font-bold tracking-[-0.04em]">
            Good to see <span className="text-ink-orange">you.</span>
          </h1>
          <p className="m-0 text-[length:var(--text-body)] text-[var(--ink-line)]">
            Your home&apos;s readiness, today&apos;s tasks and the morning digest from Inkfish AI are waiting.
          </p>
        </div>
        <p className="m-0 text-[length:var(--text-small)] text-ink-mist">
          UK-hosted · two-step verification required · every sign-in is logged
        </p>
      </section>
      <section className="flex flex-col items-center justify-center gap-5 bg-[var(--ground-0)] p-11">
        <div className="surface-card w-full max-w-[440px] p-[26px]">
          <h2 className="mt-0 mb-3.5 text-[26px] leading-tight font-bold">Sign in</h2>
          {banner ? (
            <p role="alert" className="mt-0 font-semibold text-[var(--status-red-fg)]">
              {banner}
            </p>
          ) : null}
          <SignInForm unavailable={unavailable} />
        </div>
        <p className="m-0 text-[length:var(--text-small)] text-ink-slate">
          Council commissioner? Use the same sign-in. Your authority decides what you can see.
        </p>
      </section>
    </main>
  );
}
