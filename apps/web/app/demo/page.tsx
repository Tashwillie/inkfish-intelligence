import { Button } from "../../components/button";
import { PublicFrame } from "../../components/public-frame";
import { bookDemoAction } from "./actions";

export const metadata = { title: "Book a demo · Inkfish Intelligence" };

export default async function DemoPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const params = await searchParams;
  const status = params.status;
  return (
    <PublicFrame title="Book a demo">
      {status === "not-connected" ? (
        <p>This form is not connected yet. It was not saved. The owner still needs to choose a UK Zoho address.</p>
      ) : null}
      {status === "sent" ? <p>Thank you. We have passed your details on.</p> : null}
      {status === "check" ? <p>Check your name, work email and organisation.</p> : null}
      <form action={bookDemoAction} className="flex max-w-md flex-col gap-3">
        <label className="flex flex-col gap-1 font-semibold" htmlFor="demo-name">
          Your name
          <input id="demo-name" name="name" required className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-[inherit] font-normal" />
        </label>
        <label className="flex flex-col gap-1 font-semibold" htmlFor="demo-email">
          Work email
          <input id="demo-email" name="email" type="email" required className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-[inherit] font-normal" />
        </label>
        <label className="flex flex-col gap-1 font-semibold" htmlFor="demo-org">
          Organisation
          <input id="demo-org" name="organisation" required className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-[inherit] font-normal" />
        </label>
        <label className="flex flex-col gap-1 font-semibold" htmlFor="demo-message">
          What do you want to see?
          <textarea id="demo-message" name="message" rows={4} className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 py-2 font-[inherit] font-normal" />
        </label>
        <Button type="submit" variant="primary">
          Send
        </Button>
      </form>
    </PublicFrame>
  );
}
