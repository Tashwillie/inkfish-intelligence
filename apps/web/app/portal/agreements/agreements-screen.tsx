import { Button } from "../../../components/button";
import { Card } from "../../../components/card";
import { PageHeader } from "../../../components/page-header";
import { recordAgreementAction } from "./actions";

export type AgreementItem = {
  id: string;
  authorityId: string;
  signedAt: string | null;
  expiresAt: string | null;
  reference: string | null;
  access: "open" | "closed";
};

export function AgreementsScreen({
  summary,
  agreements,
  canRecord,
  loadError,
}: {
  summary: string;
  agreements: readonly AgreementItem[];
  canRecord: boolean;
  loadError: string | null;
}) {
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader eyebrow="Portal" title="Agreements and access" description={summary} />
      {loadError ? <p className="m-0">{loadError}</p> : null}
      <Card title="Access">
        {agreements.length === 0 ? <p className="m-0">No agreement is on file. Access is closed.</p> : null}
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {agreements.map((agreement) => (
            <li key={agreement.id} className="border-t border-[var(--hairline)] pt-3">
              <p className="m-0 font-semibold">{agreement.access === "open" ? "Access is open" : "Access is closed"}</p>
              <p className="m-0 text-ink-slate">
                {agreement.signedAt ? `Signed ${agreement.signedAt.slice(0, 10)}` : "Not signed"}
                {agreement.expiresAt ? ` · expires ${agreement.expiresAt.slice(0, 10)}` : ""}
                {agreement.reference ? ` · ${agreement.reference}` : ""}
              </p>
            </li>
          ))}
        </ul>
      </Card>
      {canRecord ? (
        <Card title="Record a signature">
          <form action={recordAgreementAction} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 font-semibold" htmlFor="agreement-authority">
              Authority id
              <input id="agreement-authority" name="authorityId" required className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-[inherit] font-normal" />
            </label>
            <label className="flex flex-col gap-1 font-semibold" htmlFor="agreement-signed">
              Date signed
              <input id="agreement-signed" name="signedOn" type="date" required className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-[inherit] font-normal" />
            </label>
            <label className="flex flex-col gap-1 font-semibold" htmlFor="agreement-expires">
              Expiry date
              <input id="agreement-expires" name="expiresOn" type="date" className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-[inherit] font-normal" />
            </label>
            <label className="flex flex-col gap-1 font-semibold" htmlFor="agreement-reference">
              Short reference
              <input id="agreement-reference" name="reference" maxLength={80} className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-[inherit] font-normal" />
            </label>
            <p className="m-0 text-ink-slate">Do not paste the agreement. Keep the text with the people who signed it.</p>
            <Button type="submit" variant="primary">Record signature</Button>
          </form>
        </Card>
      ) : null}
    </main>
  );
}
