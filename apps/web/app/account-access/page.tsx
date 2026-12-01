import { BrandMark } from "../../components/brand-mark";
import { Button } from "../../components/button";
import { stubUser } from "../../lib/stub-user";
import { ResetForm } from "./reset-form";

export const metadata = { title: "Account access · Inkfish Intelligence" };

export default function AccountAccessPage() {
  return (
    <main className="mx-auto flex w-full max-w-[1240px] flex-col gap-7 px-5 py-7 md:px-10">
      <a href="/sign-in" className="self-start no-underline">
        <BrandMark tone="on-light" />
      </a>
      <header>
        <p className="m-0 flex items-center gap-2 text-[length:var(--text-eyebrow)] font-bold tracking-[0.14em] text-ink-orange-text uppercase">
          <span aria-hidden="true" className="h-0.5 w-[18px] bg-ink-orange" />
          Account access
        </p>
        <h1 className="mt-2 mb-0 text-[length:var(--text-display-2)] leading-tight font-bold tracking-[-0.035em]">
          Getting in, <span className="text-ink-orange-text">safely.</span>
        </h1>
      </header>
      <div className="grid items-start gap-[18px] lg:grid-cols-3">
        <section className="surface-card p-[26px]">
          <ResetForm />
        </section>
        <section className="surface-card flex flex-col gap-3.5 p-[26px]">
          <p className="m-0 text-[length:var(--text-label)] font-bold tracking-[0.08em] text-ink-slate uppercase">
            B · First sign-in
          </p>
          <h2 className="m-0 text-[20px] leading-tight font-bold">Set up two-step verification</h2>
          <p className="m-0 text-[length:var(--text-small)] text-ink-slate">
            Scan this with an authenticator app, then enter the code. The identity provider shows the code.
          </p>
          <ol className="m-0 flex list-decimal flex-col gap-2 pl-5">
            <li>Open your authenticator app</li>
            <li>Add an account and scan the code</li>
            <li>Enter the 6 digits on the next step</li>
          </ol>
          <Button href="/sign-in/verify" variant="primary">
            Continue to verification
          </Button>
          <p className="m-0 text-[length:var(--text-small)] text-ink-slate">
            Or add a passkey. Use your fingerprint, face or device PIN. Recommended on personal devices.
          </p>
        </section>
        <section className="surface-card flex flex-col gap-3.5 p-[26px]">
          <p className="m-0 text-[length:var(--text-label)] font-bold tracking-[0.08em] text-ink-slate uppercase">
            C · Invitation
          </p>
          <h2 className="m-0 text-[20px] leading-tight font-bold">Join {stubUser.home}</h2>
          <p className="m-0">
            {stubUser.name} (Registered Manager) invited you as a Residential Support Worker.
          </p>
          <p className="m-0 text-[length:var(--text-small)] text-ink-slate">
            You set your password with the identity provider. Next: two-step verification, then your induction
            checklist and required reading.
          </p>
          <Button href="/sign-in/verify" variant="primary">
            Accept and continue
          </Button>
        </section>
      </div>
      <p className="m-0 max-w-[680px] text-ink-slate">
        Shared tablets. On house tablets you sign in with your own account. The tablet locks after 15 minutes.
      </p>
    </main>
  );
}
