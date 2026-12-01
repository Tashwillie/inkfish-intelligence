import { PublicFrame } from "../../components/public-frame";

export const metadata = { title: "Inkfish AI · Inkfish Intelligence" };

export default function PublicAiPage() {
  return (
    <PublicFrame title="Inkfish AI drafts. People decide.">
      <p>Inkfish AI reads signed records the person is allowed to see and drafts a summary or a Reg 45 section. Every sentence cites its sources, or it is dropped. A named person approves, edits or rejects the draft. The model does not set compliance status.</p>
      <p>Processing stays in the UK. The live service uses a stub until in-region model hosting is confirmed.</p>
    </PublicFrame>
  );
}
