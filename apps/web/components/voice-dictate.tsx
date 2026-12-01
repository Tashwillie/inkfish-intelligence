"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "./button";

// T-074. FR-REC-5 / DECISION-24. Browser speech plus a light tidy.
// The tidy is a proposal. It is written only when the member of staff chooses Use tidy.

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: { results: ArrayLike<{ 0: { transcript: string }; isFinal: boolean }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};

type SpeechWindow = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

export function VoiceDictate({
  targetId,
  onTranscript,
}: {
  targetId: string;
  onTranscript?: (text: string) => void;
}) {
  const [listening, setListening] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [note, setNote] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);
  const recognition = useRef<SpeechRecognitionLike | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      recognition.current?.stop();
      if (timer.current) clearInterval(timer.current);
    };
  }, []);

  function propose(raw: string) {
    const tidied = tidyTranscript(raw);
    if (!tidied) return;
    setPending(tidied);
    setNote("Inkfish AI · light tidy. Use it only if it still says what you meant.");
  }

  function useTidy() {
    if (!pending) return;
    const field = document.getElementById(targetId);
    if (field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement) {
      const next = field.value.trim() ? `${field.value.trim()} ${pending}` : pending;
      field.value = next;
      field.dispatchEvent(new Event("input", { bubbles: true }));
      onTranscript?.(next);
    }
    setPending(null);
    setNote("Tidy added. Check the entry before you sign.");
  }

  function start() {
    const ctor =
      (window as SpeechWindow).SpeechRecognition ?? (window as SpeechWindow).webkitSpeechRecognition;
    if (!ctor) {
      setNote("Voice dictation is not available in this browser.");
      return;
    }
    const session = new ctor();
    session.lang = "en-GB";
    session.continuous = true;
    session.interimResults = false;
    session.onresult = (event) => {
      const parts: string[] = [];
      for (let i = 0; i < event.results.length; i += 1) {
        const result = event.results[i];
        if (result?.isFinal) parts.push(result[0]?.transcript ?? "");
      }
      const joined = parts.join(" ").trim();
      if (joined) propose(joined);
    };
    session.onerror = () => {
      setListening(false);
      setNote("Dictation stopped. You can type the entry instead.");
    };
    session.onend = () => {
      setListening(false);
      if (timer.current) clearInterval(timer.current);
    };
    recognition.current = session;
    setSeconds(0);
    setListening(true);
    setNote("Speak normally. Names stay as you say them.");
    timer.current = setInterval(() => setSeconds((value) => value + 1), 1000);
    session.start();
  }

  function stop() {
    recognition.current?.stop();
    setListening(false);
    if (timer.current) clearInterval(timer.current);
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {listening ? (
          <Button type="button" variant="primary" onClick={stop}>
            Stop · {formatClock(seconds)}
          </Button>
        ) : (
          <Button type="button" variant="primary" onClick={start}>
            Hold to dictate
          </Button>
        )}
        {listening ? (
          <span className="text-[length:var(--text-small)] font-semibold text-[var(--status-amber-fg)]">
            Recording
          </span>
        ) : (
          <Button type="button" onClick={() => propose(readField(targetId))}>
            Tidy what I typed
          </Button>
        )}
      </div>
      {pending ? (
        <div className="rounded-flat border border-dashed border-ink-orange px-3 py-2">
          <p className="m-0 text-[length:var(--text-label)] font-bold tracking-[0.08em] text-ink-orange-text uppercase">
            Proposed tidy
          </p>
          <p className="m-0 mt-1">{pending}</p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button type="button" variant="primary" onClick={useTidy}>
              Use tidy
            </Button>
            <Button type="button" onClick={() => setPending(null)}>
              Discard
            </Button>
          </div>
        </div>
      ) : null}
      {note ? <p className="m-0 text-[length:var(--text-small)] text-ink-slate">{note}</p> : null}
    </div>
  );
}

export function tidyTranscript(value: string): string {
  const trimmed = value.replace(/\s+/g, " ").trim();
  if (!trimmed) return "";
  const capped = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
  return /[.!?]$/.test(capped) ? capped : `${capped}.`;
}

export function suggestStandardCodes(text: string): readonly string[] {
  const lower = text.toLowerCase();
  const codes = new Set<string>();
  if (/\b(said|feel|want|wish|view|voice)\b/.test(lower)) codes.add("QS2");
  if (/\b(school|college|lesson|teacher|education)\b/.test(lower)) codes.add("QS3");
  if (/\b(play|park|hobby|achievement|proud)\b/.test(lower)) codes.add("QS4");
  if (/\b(health|doctor|dentist|medication|well-?being)\b/.test(lower)) codes.add("QS5");
  if (/\b(brother|sister|family|mum|dad|parent|social worker|relationship)\b/.test(lower)) {
    codes.add("QS6");
  }
  if (/\b(missing|incident|restraint|police|hurt|risk)\b/.test(lower)) codes.add("QS7");
  if (codes.size === 0 && lower.length > 20) codes.add("QS1");
  return [...codes];
}

function readField(targetId: string): string {
  const field = document.getElementById(targetId);
  if (field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement) return field.value;
  return "";
}

function formatClock(total: number): string {
  const minutes = String(Math.floor(total / 60)).padStart(2, "0");
  const seconds = String(total % 60).padStart(2, "0");
  return `${minutes}:${seconds}`;
}
