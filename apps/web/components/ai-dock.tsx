"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import mark from "../../../design/assets/mark-orange.png";
import { Button } from "./button";
import { demoSession } from "./demo-session";
import { phaseCopy, promptsFor, type DockPhase } from "./ai-dock-prompts";

export function AiDock({
  context,
  defaultOpen = false,
  fixed = true,
  waiting,
  childId,
}: {
  context: string;
  defaultOpen?: boolean;
  fixed?: boolean;
  waiting?: number;
  childId?: string;
}) {
  const titleId = useId();
  const panel = useRef<HTMLElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const [open, setOpen] = useState(defaultOpen);
  const [phase, setPhase] = useState<DockPhase>("idle");
  const [draft, setDraft] = useState("");
  const returnFocus = useRef(false);
  const prompts = promptsFor(context);

  useEffect(() => {
    if (!fixed) return;
    const stored = window.localStorage.getItem("inkfish.dock.open");
    if (stored === "open") setOpen(true);
    if (stored === "closed") setOpen(false);
  }, [fixed]);

  useEffect(() => {
    if (!fixed) return;
    window.localStorage.setItem("inkfish.dock.open", open ? "open" : "closed");
  }, [fixed, open]);

  useEffect(() => {
    if (open) {
      panel.current?.focus();
      return;
    }
    if (returnFocus.current) {
      returnFocus.current = false;
      opener.current?.focus();
    }
  }, [open]);

  function close() {
    returnFocus.current = true;
    setOpen(false);
  }

  async function send() {
    const question = field.current?.value.trim() ?? "";
    if (!question) return;
    if (typeof navigator !== "undefined" && navigator.onLine === false) {
      setPhase("offline");
      setDraft("");
      return;
    }
    setPhase("thinking");
    setDraft("");
    try {
      const response = await fetch("/ai/dock/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question, ...(childId ? { childId } : {}) }),
      });
      if (!response.ok) {
        setPhase("error");
        return;
      }
      const body = (await response.json()) as { state?: string; text?: string };
      if (body.state === "draft" && typeof body.text === "string" && body.text.includes("[rec:")) {
        setDraft(body.text);
        setPhase("draft");
        return;
      }
      setPhase("no_sources");
    } catch {
      setPhase("error");
    }
  }

  function onInputKey(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void send();
    }
  }

  if (!open) {
    return (
      <div className={fixed ? "fixed right-5 bottom-5 z-30 max-[900px]:bottom-[4.75rem]" : ""}>
        <button
          ref={opener}
          type="button"
          data-surface="dark"
          className="flex h-[54px] max-[900px]:min-h-11 items-center gap-2.5 rounded-flat border border-white/25 bg-ink-teal pr-[18px] pl-3.5 font-bold text-white shadow-[var(--shadow-dock-pill)]"
          onClick={() => setOpen(true)}
        >
          <img src={mark.src} alt="" className="h-7 w-auto" />
          Ask Inkfish AI
          {waiting === 0 ? null : (
            <span className="flex h-5 min-w-5 items-center justify-center rounded-flat bg-ink-orange px-1 text-[length:var(--text-chip)] text-ink-deep">
              {waiting ?? demoSession.aiWaiting}
              <span className="sr-only"> waiting</span>
            </span>
          )}
        </button>
      </div>
    );
  }

  return (
    <div className={fixed ? "fixed right-5 bottom-5 z-30" : "w-[384px] max-w-full"}>
      <section
        ref={panel}
        role="dialog"
        aria-modal={fixed}
        aria-labelledby={titleId}
        tabIndex={-1}
        className="flex h-[580px] w-[384px] max-w-[calc(100vw-40px)] flex-col overflow-hidden rounded-flat border border-[var(--glass-card-border)] bg-[var(--glass-dock)] shadow-[var(--shadow-dock)] backdrop-blur-[28px] outline-none"
        onKeyDown={(event) => {
          if (event.key === "Escape") close();
        }}
      >
        <header className="flex items-center gap-2.5 bg-ink-teal px-3.5 py-3 text-white">
          <img src={mark.src} alt="" className="h-7 w-auto" />
          <div className="min-w-0 flex-1" id={titleId}>
            <div className="font-bold">Inkfish AI</div>
            <div className="text-[length:var(--text-small)] text-[var(--ink-pale)]">Sees only what you can see · UK only</div>
          </div>
          <a className="px-2 font-semibold text-white" href="/ai/drafts">
            Drafts
          </a>
          <button type="button" className="px-2 font-semibold" onClick={close}>
            Minimise
          </button>
        </header>
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3.5">
          <p className="m-0">
            <span className="inline-flex rounded-flat bg-status-neutral-bg px-2 py-0.5 text-[length:var(--text-chip)] font-semibold">
              Context: {context}
            </span>
          </p>
          <div className="flex flex-wrap gap-2">
            {prompts.map((prompt) => (
              <button
                key={prompt}
                type="button"
                className="rounded-flat border border-[var(--glass-button-border)] bg-[var(--glass-button)] px-2.5 py-1.5 text-left text-[length:var(--text-small)] font-semibold"
                onClick={() => {
                  if (field.current) field.current.value = prompt;
                  field.current?.focus();
                }}
              >
                {prompt}
              </button>
            ))}
          </div>
          <div className="surface-ai flex flex-col gap-2.5 p-3.5" aria-live="polite">
            <p className="m-0 text-[length:var(--text-label)] font-bold tracking-[0.1em] text-ink-orange-text uppercase">
              Inkfish AI · {phase === "draft" ? "draft" : phase.replaceAll("_", " ")}
            </p>
            <p className="m-0">{phase === "draft" ? draft : phaseCopy(phase)}</p>
            {phase === "draft" ? (
              <div className="flex flex-wrap gap-2">
                <Button size="small" variant="primary" href="/ai/drafts">
                  Use draft
                </Button>
                <Button size="small" onClick={() => field.current?.focus()}>
                  Edit
                </Button>
                <Button
                  size="small"
                  onClick={() => {
                    setDraft("");
                    setPhase("idle");
                  }}
                >
                  Discard
                </Button>
              </div>
            ) : null}
          </div>
        </div>
        <div className="border-t border-[var(--hairline)] p-3.5">
          <label className="sr-only" htmlFor={`${titleId}-message`}>
            Message Inkfish AI
          </label>
          <textarea
            ref={field}
            id={`${titleId}-message`}
            rows={2}
            placeholder="Message Inkfish AI"
            className="min-h-10 w-full resize-none rounded-flat border border-[var(--glass-input-border)] bg-[var(--glass-input)] px-3 py-2 font-[inherit]"
            onKeyDown={onInputKey}
          />
          <div className="mt-2 flex items-center justify-between gap-2">
            <p className="m-0 text-[length:var(--text-small)] text-ink-slate">
              AI drafts. People decide. Every answer cites its records.
            </p>
            <Button size="small" onClick={() => void send()}>
              Send
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
