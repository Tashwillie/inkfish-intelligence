// T-061. FR-CMP-1. ADR-004 / ADR-005.
// Pure rules for the 2015 Quality Standards and SCCIF April 2026.
// Thresholds that the RI has not signed are passed in by the caller.
// Regulation numbers marked unverified in docs/05 stay unverified here.

import type { RuleOutcome } from "./pack";

export const SCCIF_PACK_ID = "sccif-ch-2026-04";
export const SCCIF_PACK_VERSION = "1.0.0";
export const DRAFT_PACK_ID = "sccif-2027-draft";
export const DRAFT_PACK_VERSION = "0.1.0-draft";

export interface ComplianceRule {
  code: string;
  description: string;
  regulationReference: string;
  regulationVerified: boolean;
  standardCode: string;
}

const missingExplanation = "Not enough signed records to judge this rule.";

function outcome(
  status: RuleOutcome["status"],
  explanation: string,
  regulationReference: string,
  evidenceRecordIds: readonly string[],
): RuleOutcome {
  return { status, explanation, regulationReference, evidenceRecordIds: [...evidenceRecordIds] };
}

function missing(regulationReference: string): RuleOutcome {
  return outcome("amber", missingExplanation, regulationReference, []);
}

export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function dailyLogRule(input: {
  day: string;
  today: string;
  signedDailyLogIds: readonly string[] | null;
}): RuleOutcome {
  const regulation = "CHR-2015-6";
  if (input.signedDailyLogIds === null) return missing(regulation);
  if (input.signedDailyLogIds.length > 0) {
    return outcome(
      "green",
      "A signed daily log is on file for this day.",
      regulation,
      input.signedDailyLogIds,
    );
  }
  if (input.day >= input.today) {
    return outcome(
      "amber",
      "This day is not over, and there is no signed daily log yet.",
      regulation,
      [],
    );
  }
  return outcome("red", "No signed daily log is on file for this day.", regulation, []);
}

export function weeklyEntryRule(
  regulation: string,
  noun: string,
  input: { weekEnding: string; today: string; recordIds: readonly string[] | null },
): RuleOutcome {
  if (input.recordIds === null) return missing(regulation);
  if (input.recordIds.length > 0) {
    return outcome(
      "green",
      `A signed ${noun} record is on file for this week.`,
      regulation,
      input.recordIds,
    );
  }
  if (input.today <= input.weekEnding) {
    return outcome(
      "amber",
      `This week is not over, and there is no signed ${noun} record yet.`,
      regulation,
      [],
    );
  }
  return outcome("red", `No signed ${noun} record is on file for this week.`, regulation, []);
}

export function voiceWeeklyRule(input: {
  weekEnding: string;
  today: string;
  recordIds: readonly string[] | null;
}): RuleOutcome {
  return weeklyEntryRule("CHR-2015-7", "voice of the child", input);
}

export function enjoymentWeeklyRule(input: {
  weekEnding: string;
  today: string;
  recordIds: readonly string[] | null;
}): RuleOutcome {
  return weeklyEntryRule("CHR-2015-9", "enjoyment or achievement", input);
}

export function attendanceRule(input: {
  schoolDay: string;
  today: string;
  attendanceRecordIds: readonly string[] | null;
}): RuleOutcome {
  const regulation = "CHR-2015-8";
  if (input.attendanceRecordIds === null) return missing(regulation);
  if (input.attendanceRecordIds.length > 0) {
    return outcome(
      "green",
      "Attendance is recorded for this school day.",
      regulation,
      input.attendanceRecordIds,
    );
  }
  if (input.schoolDay >= input.today) {
    return outcome(
      "amber",
      "This school day is not over, and attendance is not recorded yet.",
      regulation,
      [],
    );
  }
  return outcome("red", "Attendance is not recorded for this school day.", regulation, []);
}

export function missedDoseRule(input: {
  today: string;
  missed: readonly { id: string; on: string }[] | null;
  flaggedIds: readonly string[];
}): RuleOutcome {
  const regulation = "CHR-2015-10";
  if (input.missed === null) return missing(regulation);
  if (input.missed.length === 0) {
    return outcome("green", "No missed doses are on file.", regulation, []);
  }
  const unflagged = input.missed.filter((dose) => !input.flaggedIds.includes(dose.id));
  if (unflagged.length === 0) {
    return outcome(
      "green",
      "Every missed dose is flagged.",
      regulation,
      input.missed.map((dose) => dose.id),
    );
  }
  const stillOpen = unflagged.every((dose) => dose.on >= input.today);
  return outcome(
    stillOpen ? "amber" : "red",
    stillOpen ? "A missed dose from today is not flagged yet." : "A missed dose is not flagged.",
    regulation,
    input.missed.map((dose) => dose.id),
  );
}

export function relationshipsRule(input: { recordIds: readonly string[] | null }): RuleOutcome {
  const regulation = "CHR-2015-11";
  if (input.recordIds === null) return missing(regulation);
  if (input.recordIds.length > 0) {
    return outcome("green", "Key relationships are recorded.", regulation, input.recordIds);
  }
  return outcome("red", "No key relationship record is on file.", regulation, []);
}

export function returnInterviewRule(input: {
  returned: boolean;
  interviewRecordIds: readonly string[] | null;
}): RuleOutcome {
  const regulation = "CHR-2015-12";
  if (!input.returned) {
    return outcome(
      "amber",
      "The child is still away, so the return interview is not due.",
      regulation,
      [],
    );
  }
  if (input.interviewRecordIds === null) return missing(regulation);
  if (input.interviewRecordIds.length > 0) {
    return outcome(
      "green",
      "The return interview is recorded.",
      regulation,
      input.interviewRecordIds,
    );
  }
  return outcome(
    "red",
    "The child has returned and the return interview is not recorded.",
    regulation,
    [],
  );
}

export function restraintDebriefRule(input: {
  occurredAt: string;
  now: string;
  thresholdHours: number | null;
  debriefRecordIds: readonly string[] | null;
}): RuleOutcome {
  const regulation = "CHR-2015-12";
  if (input.debriefRecordIds === null) return missing(regulation);
  if (input.debriefRecordIds.length > 0) {
    return outcome(
      "green",
      "The restraint debrief is recorded.",
      regulation,
      input.debriefRecordIds,
    );
  }
  if (input.thresholdHours === null) {
    return outcome(
      "amber",
      "No debrief threshold is set, so this cannot be judged.",
      regulation,
      [],
    );
  }
  const elapsed = Date.parse(input.now) - Date.parse(input.occurredAt);
  const within = elapsed < input.thresholdHours * 60 * 60 * 1000;
  return outcome(
    within ? "amber" : "red",
    within
      ? "The debrief threshold has not passed yet."
      : "The restraint debrief is past the threshold.",
    regulation,
    [],
  );
}

export function reg44Rule(input: {
  month: string;
  today: string;
  reportRecordIds: readonly string[] | null;
}): RuleOutcome {
  const regulation = "CHR-2015-44";
  if (input.reportRecordIds === null) return missing(regulation);
  if (input.reportRecordIds.length > 0) {
    return outcome(
      "green",
      "The Reg 44 report for this month is on file.",
      regulation,
      input.reportRecordIds,
    );
  }
  if (input.today.startsWith(input.month)) {
    return outcome(
      "amber",
      "This month is not over, and the Reg 44 report is not on file yet.",
      regulation,
      [],
    );
  }
  return outcome("red", "The Reg 44 report for this month is not on file.", regulation, []);
}

export function dueDateRule(
  regulation: string,
  noun: string,
  input: { dueOn: string | null; today: string; evidenceRecordIds?: readonly string[] | null },
): RuleOutcome {
  if (input.evidenceRecordIds === null) return missing(regulation);
  const evidence = input.evidenceRecordIds ?? [];
  if (input.dueOn === null) {
    return outcome("amber", `No ${noun} date is on file.`, regulation, evidence);
  }
  if (input.dueOn < input.today) {
    return outcome("red", `The ${noun} date has passed.`, regulation, evidence);
  }
  if (input.dueOn <= addDays(input.today, 30)) {
    return outcome("amber", `The ${noun} date is within 30 days.`, regulation, evidence);
  }
  return outcome("green", `The ${noun} date is in the future.`, regulation, evidence);
}

export function supervisionRule(input: {
  dueOn: string | null;
  today: string;
  evidenceRecordIds?: readonly string[] | null;
}): RuleOutcome {
  return dueDateRule("CHR-2015-13", "supervision", input);
}

export function planReviewRule(input: {
  dueOn: string | null;
  today: string;
  evidenceRecordIds?: readonly string[] | null;
}): RuleOutcome {
  return dueDateRule("CHR-2015-14", "plan review", input);
}

export function reg45Rule(input: {
  dueOn: string | null;
  today: string;
  evidenceRecordIds?: readonly string[] | null;
}): RuleOutcome {
  return dueDateRule("CHR-2015-45", "Reg 45 review", input);
}

export function trainingCurrentRule(input: {
  state: "in_date" | "expiring" | "overdue" | null;
  evidenceRecordIds: readonly string[] | null;
}): RuleOutcome {
  const regulation = "CHR-2015-13";
  if (input.state === null || input.evidenceRecordIds === null) return missing(regulation);
  if (input.state === "in_date") {
    return outcome("green", "Mandatory training is in date.", regulation, input.evidenceRecordIds);
  }
  if (input.state === "expiring") {
    return outcome(
      "amber",
      "Mandatory training expires within 30 days.",
      regulation,
      input.evidenceRecordIds,
    );
  }
  return outcome("red", "Mandatory training is overdue.", regulation, input.evidenceRecordIds);
}

export function qualificationDueRule(
  regulation: string,
  noun: string,
  input: {
    dueOn: string | null;
    achievedOn: string | null;
    today: string;
    evidenceRecordIds: readonly string[] | null;
  },
): RuleOutcome {
  if (input.evidenceRecordIds === null) return missing(regulation);
  if (input.achievedOn) {
    return outcome("green", `${noun} is achieved.`, regulation, input.evidenceRecordIds);
  }
  if (input.dueOn === null) {
    return outcome(
      "amber",
      `No ${noun} date is on file. The regulation timescale is not verified.`,
      regulation,
      [],
    );
  }
  if (input.dueOn < input.today) {
    return outcome(
      "red",
      `${noun} is past the date set for this service.`,
      regulation,
      input.evidenceRecordIds,
    );
  }
  if (input.dueOn <= addDays(input.today, 30)) {
    return outcome("amber", `${noun} is due within 30 days.`, regulation, input.evidenceRecordIds);
  }
  return outcome("green", `${noun} is not due yet.`, regulation, input.evidenceRecordIds);
}

export function level3Rule(input: {
  dueOn: string | null;
  achievedOn: string | null;
  today: string;
  evidenceRecordIds: readonly string[] | null;
}): RuleOutcome {
  return qualificationDueRule("CHR-2015-32", "Level 3", input);
}

export function level5Rule(input: {
  dueOn: string | null;
  achievedOn: string | null;
  today: string;
  evidenceRecordIds: readonly string[] | null;
}): RuleOutcome {
  return qualificationDueRule("CHR-2015-28", "Level 5", input);
}

export const sccifRules: readonly ComplianceRule[] = [
  {
    code: "QS1-DAILY-LOG",
    description: "Each child has a signed daily log every day.",
    regulationReference: "CHR-2015-6",
    regulationVerified: true,
    standardCode: "QS1",
  },
  {
    code: "QS2-VOICE-WEEKLY",
    description: "A voice of the child record at least weekly.",
    regulationReference: "CHR-2015-7",
    regulationVerified: true,
    standardCode: "QS2",
  },
  {
    code: "QS3-ATTENDANCE",
    description: "Attendance recorded each school day.",
    regulationReference: "CHR-2015-8",
    regulationVerified: true,
    standardCode: "QS3",
  },
  {
    code: "QS4-ENJOYMENT",
    description: "An enjoyment or achievement record at least weekly.",
    regulationReference: "CHR-2015-9",
    regulationVerified: true,
    standardCode: "QS4",
  },
  {
    code: "QS5-MISSED-DOSE",
    description: "Missed doses are flagged.",
    regulationReference: "CHR-2015-10",
    regulationVerified: true,
    standardCode: "QS5",
  },
  {
    code: "QS6-RELATIONSHIPS",
    description: "Key relationships are recorded.",
    regulationReference: "CHR-2015-11",
    regulationVerified: true,
    standardCode: "QS6",
  },
  {
    code: "QS7-RETURN-INTERVIEW",
    description: "A missing episode has a return interview once the child is back.",
    regulationReference: "CHR-2015-12",
    regulationVerified: true,
    standardCode: "QS7",
  },
  {
    code: "QS7-RESTRAINT-DEBRIEF",
    description: "A restraint debrief is recorded within the threshold supplied for the service.",
    regulationReference: "CHR-2015-12",
    regulationVerified: true,
    standardCode: "QS7",
  },
  {
    code: "QS8-REG44",
    description: "A Reg 44 report is on file each month.",
    regulationReference: "CHR-2015-44",
    regulationVerified: true,
    standardCode: "QS8",
  },
  {
    code: "QS8-REG45",
    description: "The Reg 45 review date is in cycle.",
    regulationReference: "CHR-2015-45",
    regulationVerified: true,
    standardCode: "QS8",
  },
  {
    code: "QS8-SUPERVISION",
    description: "Supervision is in date.",
    regulationReference: "CHR-2015-13",
    regulationVerified: true,
    standardCode: "QS8",
  },
  {
    code: "QS8-TRAINING",
    description: "Mandatory training is current.",
    regulationReference: "CHR-2015-13",
    regulationVerified: true,
    standardCode: "QS8",
  },
  {
    code: "QS9-PLAN-REVIEW",
    description: "The plan review date is in date.",
    regulationReference: "CHR-2015-14",
    regulationVerified: true,
    standardCode: "QS9",
  },
  {
    code: "WF-LEVEL3",
    description: "Level 3 is achieved by the date held as unverified framework data.",
    regulationReference: "CHR-2015-32",
    regulationVerified: false,
    standardCode: "QS8",
  },
  {
    code: "WF-LEVEL5",
    description: "Level 5 is achieved by the date held as unverified framework data.",
    regulationReference: "CHR-2015-28",
    regulationVerified: false,
    standardCode: "QS8",
  },
];

/** Proposed 2027 areas. Draft only: it regroups the v1 rules and does not grade a home. */
export const draftAreas: readonly { code: string; title: string; ruleCodes: readonly string[] }[] =
  [
    {
      code: "experiences_and_progress",
      title: "Experiences and progress",
      ruleCodes: [
        "QS1-DAILY-LOG",
        "QS3-ATTENDANCE",
        "QS4-ENJOYMENT",
        "QS5-MISSED-DOSE",
        "QS9-PLAN-REVIEW",
      ],
    },
    {
      code: "enduring_relationships",
      title: "Enduring relationships",
      ruleCodes: ["QS2-VOICE-WEEKLY", "QS6-RELATIONSHIPS"],
    },
    {
      code: "help_and_protection",
      title: "Help and protection",
      ruleCodes: ["QS7-RETURN-INTERVIEW", "QS7-RESTRAINT-DEBRIEF"],
    },
    {
      code: "leaders_and_managers",
      title: "Leaders and managers",
      ruleCodes: [
        "QS8-REG44",
        "QS8-REG45",
        "QS8-SUPERVISION",
        "QS8-TRAINING",
        "WF-LEVEL3",
        "WF-LEVEL5",
      ],
    },
  ];
