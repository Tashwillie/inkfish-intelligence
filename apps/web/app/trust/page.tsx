import { PublicFrame } from "../../components/public-frame";

export const metadata = { title: "Trust · Inkfish Intelligence" };

export default function TrustPage() {
  return (
    <PublicFrame title="Trust centre">
      <p>The service is built for the UK. Records stay in eu-west-2. Logs store identifiers, not children's words.</p>
      <p>Signed records are not edited in place. AI output is a draft until a person approves it. Commissioners are gated by a signed data sharing agreement.</p>
      <p>Retention periods in the product documents are not legally signed off.</p>
    </PublicFrame>
  );
}
