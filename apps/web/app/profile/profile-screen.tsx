import { Button } from "../../components/button";
import { Card } from "../../components/card";
import { PageHeader } from "../../components/page-header";

export function ProfileScreen({
  name,
  email,
  role,
  homes,
  homesError,
  mfaEnrolled,
}: {
  name: string;
  email: string;
  role: string;
  homes: readonly string[];
  homesError: string | null;
  mfaEnrolled: boolean | null;
}) {
  const homeText = homesError ? homesError : homes.length === 0 ? "None recorded" : homes.join(", ");

  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader
        eyebrow="My work"
        title="Profile and security"
        description="Two-step verification is required. You sign in as yourself."
        actions={
          <form action="/sign-out" method="post">
            <Button type="submit">Sign out</Button>
          </form>
        }
      />
      <div className="grid items-start gap-[18px] min-[901px]:grid-cols-2">
        <Card title="My details">
          <Detail label="Name" value={name} />
          <Detail label="Work email" value={email} />
          <Detail label="Role" value={role} />
          <Detail label="Homes" value={homeText} />
        </Card>
        <Card title="Security">
          <Detail label="Two-step verification" value="Required" note="Every sign-in." />
          <Detail
            label="Recorded on the account"
            value={mfaEnrolled === true ? "Yes" : "Not recorded yet"}
          />
          <p className="m-0 text-[length:var(--text-small)] text-ink-slate">
            Each person uses their own account. A shared PIN is not in use.
          </p>
        </Card>
      </div>
    </main>
  );
}

function Detail({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div>
      <p className="m-0 text-[length:var(--text-label)] font-bold tracking-[0.08em] text-ink-slate uppercase">{label}</p>
      <p className="m-0 font-semibold">{value}</p>
      {note ? <p className="m-0 text-[length:var(--text-small)] text-ink-slate">{note}</p> : null}
    </div>
  );
}
