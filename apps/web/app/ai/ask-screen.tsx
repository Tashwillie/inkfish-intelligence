"use client";

import { useState, type FormEvent } from "react";
import { Button } from "../../components/button";
import { Card } from "../../components/card";
import { PageHeader } from "../../components/page-header";

export type AskResult =
  | { state: "idle" }
  | { state: "draft"; text: string; sources: string[] }
  | { state: "no_sources" }
  | { state: "error"; message: string };

export function AskScreen({ summary }: { summary: string }) {
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState<AskResult>({ state: "idle" });
  const [pending, setPending] = useState(false);

  async function onAsk(event: FormEvent) {
    event.preventDefault();
    const trimmed = question.trim();
    if (!trimmed) return;
    setPending(true);
    try {
      const response = await fetch("/ai/dock/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question: trimmed }),
      });
      if (!response.ok) {
        setResult({ state: "error", message: "Inkfish AI could not answer. Nothing was saved." });
        return;
      }
      const body = (await response.json()) as { state?: string; text?: string; sources?: string[] };
      if (body.state === "draft" && typeof body.text === "string" && body.text.includes("[rec:")) {
        setResult({
          state: "draft",
          text: body.text,
          sources: Array.isArray(body.sources) ? body.sources.filter((item) => typeof item === "string") : [],
        });
        return;
      }
      setResult({ state: "no_sources" });
    } catch {
      setResult({ state: "error", message: "Inkfish AI could not answer. Nothing was saved." });
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="flex flex-col gap-[18px]">
      <PageHeader eyebrow="Quality" title="Ask Inkfish AI" description={summary} />
      <Card title="Question">
        <form className="flex flex-col gap-3" onSubmit={(event) => void onAsk(event)}>
          <label className="flex flex-col gap-1 font-semibold" htmlFor="ask-question">
            Ask about signed records you can see
            <textarea
              id="ask-question"
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              rows={3}
              maxLength={500}
              className="min-h-10 w-full rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 py-2 font-[inherit] font-normal"
            />
          </label>
          <Button type="submit" variant="primary" disabled={pending}>
            {pending ? "Looking" : "Ask"}
          </Button>
        </form>
      </Card>
      <Card title="Answer">
        {result.state === "draft" ? (
          <div className="surface-ai flex flex-col gap-2 p-3.5">
            <p className="m-0 text-[length:var(--text-label)] font-bold tracking-[0.1em] text-ink-orange-text uppercase">
              Inkfish AI · draft
            </p>
            <p className="m-0">{result.text}</p>
            <p className="m-0 text-[length:var(--text-small)] text-ink-slate">Sources: {result.sources.join(", ")}</p>
          </div>
        ) : (
          <p className="m-0">
            {result.state === "no_sources"
              ? "No signed record matched. Nothing is claimed."
              : result.state === "error"
                ? result.message
                : "An answer appears here. It cites its records, or it claims nothing."}
          </p>
        )}
      </Card>
    </main>
  );
}
