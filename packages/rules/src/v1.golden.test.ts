import { describe, expect, it } from "vitest";
import { DRAFT_PACK_ID, DRAFT_PACK_VERSION, draftAreas, sccifRules } from "./v1";
import {
  attendanceRule,
  dailyLogRule,
  enjoymentWeeklyRule,
  level3Rule,
  level5Rule,
  missedDoseRule,
  planReviewRule,
  reg44Rule,
  reg45Rule,
  relationshipsRule,
  restraintDebriefRule,
  returnInterviewRule,
  supervisionRule,
  trainingCurrentRule,
  voiceWeeklyRule,
} from "./v1";

const today = "2026-12-01";

describe("QS1 daily log", () => {
  it("is green when a signed log exists", () => {
    expect(dailyLogRule({ day: "2026-11-30", today, signedDailyLogIds: ["log-1"] }).status).toBe(
      "green",
    );
  });
  it("is amber on the day itself", () => {
    expect(dailyLogRule({ day: today, today, signedDailyLogIds: [] }).status).toBe("amber");
  });
  it("is red when the day has passed with no log", () => {
    const result = dailyLogRule({ day: "2026-11-30", today, signedDailyLogIds: [] });
    expect(result.status).toBe("red");
    expect(result.regulationReference).toBe("CHR-2015-6");
    expect(result.evidenceRecordIds).toEqual([]);
  });
  it("is amber when the records were not loaded", () => {
    expect(dailyLogRule({ day: "2026-11-30", today, signedDailyLogIds: null }).explanation).toMatch(
      /Not enough/,
    );
  });
});

describe("QS2 voice of the child", () => {
  it("covers green, amber, red and missing", () => {
    expect(
      voiceWeeklyRule({ weekEnding: "2026-11-29", today, recordIds: ["voice-1"] }).status,
    ).toBe("green");
    expect(voiceWeeklyRule({ weekEnding: "2026-12-06", today, recordIds: [] }).status).toBe(
      "amber",
    );
    expect(voiceWeeklyRule({ weekEnding: "2026-11-29", today, recordIds: [] }).status).toBe("red");
    expect(voiceWeeklyRule({ weekEnding: "2026-11-29", today, recordIds: null }).status).toBe(
      "amber",
    );
  });
});

describe("QS3 attendance", () => {
  it("covers green, amber, red and missing", () => {
    expect(
      attendanceRule({ schoolDay: "2026-11-30", today, attendanceRecordIds: ["att-1"] }).status,
    ).toBe("green");
    expect(attendanceRule({ schoolDay: today, today, attendanceRecordIds: [] }).status).toBe(
      "amber",
    );
    expect(attendanceRule({ schoolDay: "2026-11-30", today, attendanceRecordIds: [] }).status).toBe(
      "red",
    );
    expect(
      attendanceRule({ schoolDay: "2026-11-30", today, attendanceRecordIds: null }).status,
    ).toBe("amber");
  });
});

describe("QS4 enjoyment", () => {
  it("covers green, amber, red and missing", () => {
    expect(
      enjoymentWeeklyRule({ weekEnding: "2026-11-29", today, recordIds: ["act-1"] }).status,
    ).toBe("green");
    expect(enjoymentWeeklyRule({ weekEnding: "2026-12-06", today, recordIds: [] }).status).toBe(
      "amber",
    );
    expect(enjoymentWeeklyRule({ weekEnding: "2026-11-29", today, recordIds: [] }).status).toBe(
      "red",
    );
    expect(enjoymentWeeklyRule({ weekEnding: "2026-11-29", today, recordIds: null }).status).toBe(
      "amber",
    );
  });
});

describe("QS5 missed doses", () => {
  it("covers green, amber, red and missing", () => {
    expect(missedDoseRule({ today, missed: [], flaggedIds: [] }).status).toBe("green");
    expect(
      missedDoseRule({ today, missed: [{ id: "dose-1", on: today }], flaggedIds: [] }).status,
    ).toBe("amber");
    expect(
      missedDoseRule({ today, missed: [{ id: "dose-1", on: "2026-11-30" }], flaggedIds: [] })
        .status,
    ).toBe("red");
    expect(missedDoseRule({ today, missed: null, flaggedIds: [] }).status).toBe("amber");
  });
});

describe("QS6 relationships", () => {
  it("is green with a record, red with none, and amber when unloaded", () => {
    expect(relationshipsRule({ recordIds: ["rel-1"] }).status).toBe("green");
    expect(relationshipsRule({ recordIds: [] }).status).toBe("red");
    expect(relationshipsRule({ recordIds: null }).status).toBe("amber");
  });
});

describe("QS7 return interview and debrief", () => {
  it("keeps a live missing episode amber", () => {
    expect(returnInterviewRule({ returned: false, interviewRecordIds: [] }).status).toBe("amber");
  });
  it("is green, red or missing once the child is back", () => {
    expect(returnInterviewRule({ returned: true, interviewRecordIds: ["int-1"] }).status).toBe(
      "green",
    );
    expect(returnInterviewRule({ returned: true, interviewRecordIds: [] }).status).toBe("red");
    expect(returnInterviewRule({ returned: true, interviewRecordIds: null }).status).toBe("amber");
  });
  it("uses the supplied debrief threshold", () => {
    const occurredAt = "2026-12-01T08:00:00.000Z";
    expect(
      restraintDebriefRule({
        occurredAt,
        now: "2026-12-01T10:00:00.000Z",
        thresholdHours: 24,
        debriefRecordIds: ["deb-1"],
      }).status,
    ).toBe("green");
    expect(
      restraintDebriefRule({
        occurredAt,
        now: "2026-12-01T10:00:00.000Z",
        thresholdHours: 24,
        debriefRecordIds: [],
      }).status,
    ).toBe("amber");
    expect(
      restraintDebriefRule({
        occurredAt,
        now: "2026-12-02T10:00:00.000Z",
        thresholdHours: 24,
        debriefRecordIds: [],
      }).status,
    ).toBe("red");
    expect(
      restraintDebriefRule({
        occurredAt,
        now: "2026-12-02T10:00:00.000Z",
        thresholdHours: 24,
        debriefRecordIds: null,
      }).status,
    ).toBe("amber");
  });
});

describe("QS8 leadership", () => {
  it("judges the Reg 44 month", () => {
    expect(reg44Rule({ month: "2026-11", today, reportRecordIds: ["r44"] }).status).toBe("green");
    expect(reg44Rule({ month: "2026-12", today, reportRecordIds: [] }).status).toBe("amber");
    expect(reg44Rule({ month: "2026-11", today, reportRecordIds: [] }).status).toBe("red");
    expect(reg44Rule({ month: "2026-11", today, reportRecordIds: null }).status).toBe("amber");
  });
  it("judges supervision, Reg 45 and plans from the due date", () => {
    expect(supervisionRule({ dueOn: "2027-03-01", today }).status).toBe("green");
    expect(reg45Rule({ dueOn: "2026-12-20", today }).status).toBe("amber");
    expect(planReviewRule({ dueOn: "2026-11-01", today }).status).toBe("red");
    expect(supervisionRule({ dueOn: null, today }).status).toBe("amber");
  });
  it("maps training currency", () => {
    expect(trainingCurrentRule({ state: "in_date", evidenceRecordIds: ["cert-1"] }).status).toBe(
      "green",
    );
    expect(trainingCurrentRule({ state: "expiring", evidenceRecordIds: ["cert-1"] }).status).toBe(
      "amber",
    );
    expect(trainingCurrentRule({ state: "overdue", evidenceRecordIds: ["cert-1"] }).status).toBe(
      "red",
    );
    expect(trainingCurrentRule({ state: null, evidenceRecordIds: null }).status).toBe("amber");
  });
});

describe("external qualifications", () => {
  it("does not treat an unverified timescale as a legal finding", () => {
    const level3 = sccifRules.find((rule) => rule.code === "WF-LEVEL3");
    const level5 = sccifRules.find((rule) => rule.code === "WF-LEVEL5");
    expect(level3?.regulationVerified).toBe(false);
    expect(level5?.regulationVerified).toBe(false);
    expect(
      level3Rule({ dueOn: "2027-06-01", achievedOn: null, today, evidenceRecordIds: [] }).status,
    ).toBe("green");
    expect(
      level3Rule({ dueOn: "2026-12-15", achievedOn: null, today, evidenceRecordIds: [] }).status,
    ).toBe("amber");
    const overdue = level5Rule({
      dueOn: "2026-11-01",
      achievedOn: null,
      today,
      evidenceRecordIds: [],
    });
    expect(overdue.status).toBe("red");
    expect(overdue.explanation).not.toMatch(/breach/i);
    expect(
      level3Rule({ dueOn: null, achievedOn: null, today, evidenceRecordIds: null }).status,
    ).toBe("amber");
    expect(
      level5Rule({
        dueOn: "2026-01-01",
        achievedOn: "2025-06-01",
        today,
        evidenceRecordIds: ["qual-1"],
      }).status,
    ).toBe("green");
  });
});

describe("draft 2027 pack", () => {
  it("regroups the v1 rules and does not add a new grading rule", () => {
    expect(DRAFT_PACK_ID).toBe("sccif-2027-draft");
    expect(DRAFT_PACK_VERSION).toBe("0.1.0-draft");
    const codes = new Set(sccifRules.map((rule) => rule.code));
    const used = draftAreas.flatMap((area) => area.ruleCodes);
    expect(new Set(used).size).toBe(used.length);
    for (const code of used) expect(codes.has(code)).toBe(true);
    expect(draftAreas.map((area) => area.code)).toEqual([
      "experiences_and_progress",
      "enduring_relationships",
      "help_and_protection",
      "leaders_and_managers",
    ]);
  });
});
