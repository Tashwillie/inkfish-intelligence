export function promptsFor(context: string): readonly [string, string, string] {
  const page = context.toLowerCase();
  if (page.includes("reg 45") || page.includes("quality")) {
    return [
      "Which standards are not recorded?",
      "Draft the next Quality Standard",
      "What is red on this page?",
    ];
  }
  if (page.includes("house") || page.includes("handover") || page.includes("shift")) {
    return ["Draft the shift summary", "What needs attention on this page?", "Draft the daily summary"];
  }
  if (page.includes("learning") || page.includes("training")) {
    return ["Who is due training?", "Which certificates expire soon?", "What is overdue?"];
  }
  return ["What needs my attention today?", "Summarise the last shift", "Draft my Reg 45 section for QS2"];
}

export type DockPhase = "idle" | "thinking" | "draft" | "no_sources" | "offline" | "error";

export function phaseCopy(phase: DockPhase): string {
  if (phase === "thinking") return "Looking at signed records you can see.";
  if (phase === "offline") return "Inkfish AI needs a connection. Nothing was sent.";
  if (phase === "error") return "Inkfish AI could not answer. Nothing was saved.";
  if (phase === "no_sources") return "No signed record matched. Nothing is claimed.";
  if (phase === "draft") return "Draft ready. Nothing is saved until you use it on a draft screen.";
  return "Ask a question about this page. I only answer from signed records you can see.";
}
