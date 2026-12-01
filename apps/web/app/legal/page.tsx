import { PublicFrame } from "../../components/public-frame";

export const metadata = { title: "Legal · Inkfish Intelligence" };

export default function LegalPage() {
  return (
    <PublicFrame title="Legal">
      <p>This hub is a draft. It has not had legal review and it is not the signed policy.</p>
      <h2>Privacy</h2>
      <p>
        The service is intended to keep records in the UK. The lawful basis, the retention periods and the sub-processor list still need legal sign-off. Do not treat the figures in the retention schedule as agreed.
      </p>
      <h2>Terms</h2>
      <p>There is no signed customer agreement in this page. Use of the product is governed by the contract the parties sign, not by this draft.</p>
      <h2>Cookies</h2>
      <p>The app uses a sign-in cookie. A public analytics tool has not been added. Any later tool must stay in the UK.</p>
    </PublicFrame>
  );
}
