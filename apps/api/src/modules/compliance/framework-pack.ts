// T-022. FR-CMP-6.
// Quality Standards QS1–QS9 and regulation references from docs/05.
// Titles and summaries are from the project regulatory map. Numbers marked
// unverified in that map stay verified = false until legal review.

export const FRAMEWORK_CODE = "SCCIF-CH-2026-04";
export const FRAMEWORK_VERSION = 1;

export type QualityStandardSeed = {
  code: "QS1" | "QS2" | "QS3" | "QS4" | "QS5" | "QS6" | "QS7" | "QS8" | "QS9";
  title: string;
  regulationCode: string;
  regulationTitle: string;
  exampleRule: string;
  recordTypes: readonly string[];
  scope: "home" | "child";
};

/** The nine Quality Standards (Regs 6–14). */
export const qualityStandardPack: readonly QualityStandardSeed[] = [
  {
    code: "QS1",
    title: "Quality and purpose of care",
    regulationCode: "CHR-2015-6",
    regulationTitle: "Regulation 6 — Quality and purpose of care standard",
    exampleRule: "Each child has a daily log every day.",
    recordTypes: ["daily_log"],
    scope: "child",
  },
  {
    code: "QS2",
    title: "Children's views, wishes and feelings",
    regulationCode: "CHR-2015-7",
    regulationTitle: "Regulation 7 — Children's wishes and feelings standard",
    exampleRule: "Voice of the child entry per child at least weekly.",
    recordTypes: ["voice_of_child", "key_work", "complaint"],
    scope: "child",
  },
  {
    code: "QS3",
    title: "Education",
    regulationCode: "CHR-2015-8",
    regulationTitle: "Regulation 8 — Education standard",
    exampleRule: "Attendance recorded each school day.",
    recordTypes: ["education"],
    scope: "child",
  },
  {
    code: "QS4",
    title: "Enjoyment and achievement",
    regulationCode: "CHR-2015-9",
    regulationTitle: "Regulation 9 — Enjoyment and achievement standard",
    exampleRule: "At least one enjoyment or achievement entry per child per week.",
    recordTypes: ["daily_log", "key_work"],
    scope: "child",
  },
  {
    code: "QS5",
    title: "Health and well-being",
    regulationCode: "CHR-2015-10",
    regulationTitle: "Regulation 10 — Health and well-being standard",
    exampleRule: "Medication administered as prescribed; missed doses flagged.",
    recordTypes: ["health", "medication_event"],
    scope: "child",
  },
  {
    code: "QS6",
    title: "Positive relationships",
    regulationCode: "CHR-2015-11",
    regulationTitle: "Regulation 11 — Positive relationships standard",
    exampleRule: "Family time and key relationships recorded.",
    recordTypes: ["family_time", "key_work"],
    scope: "child",
  },
  {
    code: "QS7",
    title: "Protection of children",
    regulationCode: "CHR-2015-12",
    regulationTitle: "Regulation 12 — Protection of children standard",
    exampleRule: "Missing episode return interview recorded; restraint debrief within threshold.",
    recordTypes: ["incident", "physical_intervention", "missing_episode"],
    scope: "child",
  },
  {
    code: "QS8",
    title: "Leadership and management",
    regulationCode: "CHR-2015-13",
    regulationTitle: "Regulation 13 — Leadership and management standard",
    exampleRule: "Reg 44 report received monthly; Reg 45 review in cycle.",
    recordTypes: ["handover"],
    scope: "home",
  },
  {
    code: "QS9",
    title: "Care planning",
    regulationCode: "CHR-2015-14",
    regulationTitle: "Regulation 14 — Care planning standard",
    exampleRule: "Plans reviewed in date.",
    recordTypes: ["key_work"],
    scope: "child",
  },
];

/** Other regulations with product impact. verified = false until legal check. */
export const extraRegulationPack: readonly {
  code: string;
  title: string;
  summary: string;
  verified: boolean;
}[] = [
  {
    code: "CHR-2015-16",
    title: "Regulation 16 — Statement of purpose",
    summary: "Home works to its statement of purpose.",
    verified: false,
  },
  {
    code: "CHR-2015-20",
    title: "Regulation 20 — Restraint and deprivation of liberty",
    summary: "Restraint only when permitted; recorded.",
    verified: false,
  },
  {
    code: "CHR-2015-23",
    title: "Regulation 23 — Medicines",
    summary: "Safe handling and administration of medicines.",
    verified: false,
  },
  {
    code: "CHR-2015-40",
    title: "Regulation 40 — Notifications",
    summary: "Notify Ofsted and others of serious events.",
    verified: true,
  },
  {
    code: "CHR-2015-44",
    title: "Regulation 44 — Independent person visits",
    summary: "Monthly independent visit and report.",
    verified: true,
  },
  {
    code: "CHR-2015-45",
    title: "Regulation 45 — Review of quality of care",
    summary: "Six-monthly quality review by the registered manager.",
    verified: true,
  },
];
