"use client";

// T-052. FR-LMS-2. scorm-again runtime; CMI commits to Learning API; sandboxed iframe.

import { useEffect, useState } from "react";

type ScormApi = {
  on: (event: string, callback: (...args: unknown[]) => void) => void;
  loadFromFlattenedJSON: (data: Record<string, unknown>) => void;
  loadFromJSON: (data: Record<string, unknown>, element?: string) => void;
  getFlattenedCMI: () => Record<string, unknown>;
  cmi?: {
    core?: { student_id?: string; student_name?: string };
    learner_id?: string;
    learner_name?: string;
  };
};

declare global {
  interface Window {
    API?: ScormApi;
    API_1484_11?: ScormApi;
  }
}

export function ScormPlayer({
  attemptId,
  scormVersion,
  courseTitle,
  entryHref,
  cmiData,
  bookmark,
  learnerName,
  learnerId,
}: {
  attemptId: string;
  scormVersion: "1.2" | "2004";
  courseTitle: string;
  entryHref: string;
  cmiData: Record<string, unknown>;
  bookmark: string | null;
  learnerName: string;
  learnerId: string;
}) {
  const [frameSrc, setFrameSrc] = useState<string | null>(null);
  const [status, setStatus] = useState("Preparing player…");

  useEffect(() => {
    let cancelled = false;
    let api: ScormApi | null = null;

    async function boot() {
      const settings = {
        autocommit: true,
        autocommitSeconds: 30,
        lmsCommitUrl: `/learning/play/${attemptId}/cmi`,
        dataCommitFormat: "flattened" as const,
        renderCommonCommitFields: true,
        commitRequestDataType: "application/json;charset=UTF-8",
        fetchMode: "same-origin" as const,
        xhrWithCredentials: true,
        requestHandler: () => {
          const flattened = api?.getFlattenedCMI() ?? {};
          return {
            cmiData: flattened,
            completionStatus: mapCompletion(flattened),
            successStatus: mapSuccess(flattened),
            score: mapScore(flattened),
            bookmark: mapBookmark(flattened, bookmark),
            totalTime: mapTotalTime(flattened),
          };
        },
        responseHandler: async (response: Response) => {
          const ok = response.ok;
          return { result: ok, errorCode: ok ? 0 : 101 };
        },
      };

      if (scormVersion === "2004") {
        const { default: Scorm2004API } = await import("scorm-again/scorm2004");
        api = new Scorm2004API(settings) as unknown as ScormApi;
        window.API_1484_11 = api;
        delete window.API;
      } else {
        const { default: Scorm12API } = await import("scorm-again/scorm12");
        api = new Scorm12API(settings) as unknown as ScormApi;
        window.API = api;
        delete window.API_1484_11;
      }

      restoreCmi(api, cmiData, bookmark);
      seedLearner(api, scormVersion, learnerId, learnerName);

      api.on("CommitSuccess", () => {
        if (!cancelled) setStatus("Progress saved");
      });
      api.on("CommitError", () => {
        if (!cancelled) setStatus("Progress could not be saved");
      });
      api.on("Terminate", () => {
        if (!cancelled) setStatus("Session ended");
      });

      if (cancelled) return;
      const href = entryHref.replace(/^\/+/, "") || "index.html";
      setFrameSrc(`/learning/play/${attemptId}/content/${href}`);
      setStatus("Playing");
    }

    void boot().catch(() => {
      if (!cancelled) setStatus("The player could not start.");
    });

    return () => {
      cancelled = true;
      delete window.API;
      delete window.API_1484_11;
    };
  }, [attemptId, scormVersion, entryHref, cmiData, bookmark, learnerId, learnerName]);

  return (
    <div className="flex flex-col gap-3">
      <p className="m-0 text-[length:var(--text-small)] text-ink-slate" aria-live="polite">
        {status}
      </p>
      <div className="overflow-hidden rounded-flat border border-[var(--glass-btn-border)] bg-white">
        {frameSrc ? (
          <iframe
            title={courseTitle}
            src={frameSrc}
            className="block h-[min(70vh,720px)] w-full border-0 bg-white"
            sandbox="allow-scripts allow-forms allow-popups allow-downloads allow-same-origin"
            allow="fullscreen"
          />
        ) : (
          <div className="flex h-[min(40vh,320px)] items-center justify-center text-[length:var(--text-small)] text-ink-slate">
            Loading course…
          </div>
        )}
      </div>
    </div>
  );
}

function restoreCmi(api: ScormApi, cmiData: Record<string, unknown>, bookmark: string | null) {
  const data = { ...cmiData };
  if (bookmark && !data["cmi.core.lesson_location"] && !data["cmi.location"]) {
    if (Object.keys(data).some((key) => key.includes("."))) {
      data["cmi.core.lesson_location"] = bookmark;
      data["cmi.location"] = bookmark;
    }
  }
  if (Object.keys(data).length === 0) return;
  if (Object.keys(data).some((key) => key.includes("."))) {
    api.loadFromFlattenedJSON(data);
    return;
  }
  api.loadFromJSON(data);
}

function seedLearner(
  api: ScormApi,
  scormVersion: "1.2" | "2004",
  learnerId: string,
  learnerName: string,
) {
  if (scormVersion === "2004") {
    if (api.cmi) {
      api.cmi.learner_id = learnerId;
      api.cmi.learner_name = learnerName;
    }
    return;
  }
  if (api.cmi?.core) {
    api.cmi.core.student_id = learnerId;
    api.cmi.core.student_name = learnerName;
  }
}

function mapCompletion(cmi: Record<string, unknown>): string {
  const lesson =
    stringish(cmi["cmi.core.lesson_status"]) ??
    stringish(cmi["cmi.completion_status"]) ??
    stringish(cmi["cmi.success_status"]);
  if (!lesson) return "incomplete";
  if (["completed", "passed"].includes(lesson)) return "completed";
  if (lesson === "not attempted" || lesson === "not_attempted") return "not_attempted";
  return "incomplete";
}

function mapSuccess(cmi: Record<string, unknown>): string {
  const value =
    stringish(cmi["cmi.success_status"]) ?? stringish(cmi["cmi.core.lesson_status"]);
  if (value === "passed") return "passed";
  if (value === "failed") return "failed";
  return "unknown";
}

function mapScore(cmi: Record<string, unknown>): number | null {
  return (
    numberish(cmi["cmi.core.score.raw"]) ??
    numberish(cmi["cmi.score.raw"]) ??
    numberish(cmi["cmi.score.scaled"])
  );
}

function mapBookmark(cmi: Record<string, unknown>, fallback: string | null): string | null {
  return (
    stringish(cmi["cmi.core.lesson_location"]) ??
    stringish(cmi["cmi.location"]) ??
    stringish(cmi["cmi.suspend_data"]) ??
    fallback
  );
}

function mapTotalTime(cmi: Record<string, unknown>): string | null {
  return (
    stringish(cmi["cmi.core.session_time"]) ??
    stringish(cmi["cmi.session_time"]) ??
    stringish(cmi["cmi.core.total_time"]) ??
    stringish(cmi["cmi.total_time"])
  );
}

function stringish(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function numberish(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() && !Number.isNaN(Number(value))) return Number(value);
  return null;
}
