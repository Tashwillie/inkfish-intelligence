import { Button } from "../../../components/button";
import { Card } from "../../../components/card";
import { PageHeader } from "../../../components/page-header";
import { replyRequestAction, sendRequestAction } from "./actions";

export type ThreadMessage = {
  id: string;
  evidencePackId: string;
  kind: "request" | "response";
  message: string;
  status: "open" | "answered";
};

export function RequestsScreen({
  summary,
  messages,
  canReply,
  loadError,
}: {
  summary: string;
  messages: readonly ThreadMessage[];
  canReply: boolean;
  loadError: string | null;
}) {
  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader eyebrow="Portal" title="Requests" description={summary} />
      {loadError ? <p className="m-0">{loadError}</p> : null}
      <Card title="Thread">
        {messages.length === 0 ? <p className="m-0">No requests yet.</p> : null}
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {messages.map((item) => (
            <li key={item.id} className="border-t border-[var(--hairline)] pt-3">
              <p className="m-0 font-semibold">{item.kind === "response" ? "Home" : "Authority"}</p>
              <p className="m-0">{item.message}</p>
            </li>
          ))}
        </ul>
      </Card>
      {canReply ? (
        <Card title="Reply">
          <form action={replyRequestAction} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 font-semibold" htmlFor="reply-pack">
              Pack id
              <input id="reply-pack" name="evidencePackId" required className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-[inherit] font-normal" />
            </label>
            <label className="flex flex-col gap-1 font-semibold" htmlFor="reply-message">
              Reply
              <textarea id="reply-message" name="message" required rows={3} className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 py-2 font-[inherit] font-normal" />
            </label>
            <Button type="submit" variant="primary">Send reply</Button>
          </form>
        </Card>
      ) : (
        <Card title="Ask">
          <form action={sendRequestAction} className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 font-semibold" htmlFor="ask-pack">
              Pack id
              <input id="ask-pack" name="evidencePackId" required className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 font-[inherit] font-normal" />
            </label>
            <label className="flex flex-col gap-1 font-semibold" htmlFor="ask-message">
              Message
              <textarea id="ask-message" name="message" required rows={3} className="min-h-10 rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 py-2 font-[inherit] font-normal" />
            </label>
            <Button type="submit" variant="primary">Send request</Button>
          </form>
        </Card>
      )}
    </main>
  );
}
