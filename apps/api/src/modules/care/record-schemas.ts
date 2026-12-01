// T-021. FR-REC-3. DECISION-10.
// Draft JSON Schemas from the record screens. Review with the RI before Gate 2.

import type { RecordType } from "./record-types";

export type JsonSchema = {
  type: "object";
  required: readonly string[];
  additionalProperties: false;
  properties: Record<string, JsonSchemaProperty>;
};

export type JsonSchemaProperty =
  | { type: "string"; minLength?: number; maxLength?: number; enum?: readonly string[] }
  | { type: "number"; minimum?: number; maximum?: number }
  | { type: "boolean" }
  | { type: "array"; items: { type: "string"; maxLength?: number }; maxItems?: number };

const text = (maxLength: number, minLength = 1): JsonSchemaProperty => ({
  type: "string",
  minLength,
  maxLength,
});

const optionalText = (maxLength: number): JsonSchemaProperty => ({
  type: "string",
  minLength: 0,
  maxLength,
});

const summary = text(8000);
const notes = optionalText(8000);

/** One schema per care record type. Bodies are validated before sign-off. */
export const recordSchemas: Record<RecordType, JsonSchema> = {
  daily_log: {
    type: "object",
    required: ["what_happened"],
    additionalProperties: false,
    properties: {
      what_happened: summary,
      child_words: optionalText(4000),
      staff_present: optionalText(500),
      notes,
    },
  },
  incident: {
    type: "object",
    required: ["what_happened", "severity"],
    additionalProperties: false,
    properties: {
      what_happened: summary,
      severity: { type: "string", enum: ["low", "medium", "high"] },
      location: optionalText(500),
      actions_taken: optionalText(4000),
      people_notified: optionalText(1000),
      notes,
    },
  },
  physical_intervention: {
    type: "object",
    required: ["what_happened", "technique", "duration_minutes"],
    additionalProperties: false,
    properties: {
      what_happened: summary,
      technique: text(500),
      duration_minutes: { type: "number", minimum: 0, maximum: 240 },
      injuries: optionalText(2000),
      debrief: optionalText(4000),
      notes,
    },
  },
  // T-028. DECISION-10. Live episode protocol, police pack and return interview.
  missing_episode: {
    type: "object",
    required: ["what_happened", "reported_at"],
    additionalProperties: false,
    properties: {
      what_happened: summary,
      reported_at: text(40),
      returned_at: optionalText(40),
      risk_level: { type: "string", enum: ["low", "medium", "high"] },
      agencies_notified: optionalText(1000),
      description: optionalText(2000),
      last_seen_wearing: optionalText(1000),
      likely_places: optionalText(2000),
      phone: optionalText(200),
      risk_factors: optionalText(2000),
      /** Completed protocol step ids, e.g. search, call, police. */
      protocol_done: { type: "array", items: { type: "string", maxLength: 40 }, maxItems: 20 },
      /** Live log lines as "ISO8601|note". */
      live_log: { type: "array", items: { type: "string", maxLength: 1000 }, maxItems: 200 },
      safe_and_well_at: optionalText(40),
      return_interview_due_at: optionalText(40),
      return_interview_at: optionalText(40),
      return_interview_by: optionalText(200),
      notes,
    },
  },
  // T-029. DECISION-9 / DECISION-10. Digital MAR: two signatures, PRN and errors.
  medication_event: {
    type: "object",
    required: ["medication_name", "dose", "outcome", "given_by", "second_checker"],
    additionalProperties: false,
    properties: {
      medication_name: text(200),
      dose: text(100),
      outcome: {
        type: "string",
        enum: ["given", "refused", "omitted", "withheld", "error", "prn"],
      },
      given_by: text(200),
      second_checker: text(200),
      scheduled_at: optionalText(40),
      is_prn: { type: "boolean" },
      reason: optionalText(2000),
      notes,
    },
  },
  // T-030. DECISION-10. Key work, education and health notes.
  key_work: {
    type: "object",
    required: ["what_happened"],
    additionalProperties: false,
    properties: {
      what_happened: summary,
      goals: optionalText(2000),
      child_words: optionalText(4000),
      notes,
    },
  },
  education: {
    type: "object",
    required: ["what_happened"],
    additionalProperties: false,
    properties: {
      what_happened: summary,
      setting: optionalText(200),
      attendance: { type: "string", enum: ["present", "absent", "late", "not_applicable"] },
      notes,
    },
  },
  health: {
    type: "object",
    required: ["what_happened"],
    additionalProperties: false,
    properties: {
      what_happened: summary,
      appointment_type: optionalText(200),
      outcome: optionalText(2000),
      notes,
    },
  },
  // T-031. DECISION-10. Complaints and compliments.
  complaint: {
    type: "object",
    required: ["what_happened", "complainant"],
    additionalProperties: false,
    properties: {
      what_happened: summary,
      complainant: text(200),
      about: optionalText(500),
      stage: { type: "string", enum: ["received", "investigating", "resolved"] },
      kind: { type: "string", enum: ["complaint", "compliment"] },
      due_at: optionalText(40),
      notes,
    },
  },
  // T-031. FR-REC-9. Safeguarding concern or allegation; flags go to named people.
  safeguarding_concern: {
    type: "object",
    required: ["what_happened", "category"],
    additionalProperties: false,
    properties: {
      what_happened: summary,
      category: {
        type: "string",
        enum: ["concern", "allegation", "exploitation", "online", "other"],
      },
      about: optionalText(500),
      referred_to: optionalText(500),
      owner: optionalText(200),
      progress: {
        type: "string",
        enum: ["open", "investigation", "strategy", "closed"],
      },
      notes,
    },
  },
  // T-032. FR-REC-7. DECISION-10 / DECISION-21. House handover with shift checks.
  handover: {
    type: "object",
    required: ["summary"],
    additionalProperties: false,
    properties: {
      summary: summary,
      risks: optionalText(4000),
      tasks: optionalText(4000),
      from_shift: optionalText(100),
      to_shift: optionalText(100),
      medication_counted: { type: "boolean" },
      keys_handed: { type: "boolean" },
      petty_cash: { type: "boolean" },
      sharps_locked: { type: "boolean" },
      door_alarm: { type: "boolean" },
      vehicle_keys: { type: "boolean" },
      notes,
    },
  },
  // T-030. DECISION-10. Voice of the child and family time.
  voice_of_child: {
    type: "object",
    required: ["child_words"],
    additionalProperties: false,
    properties: {
      child_words: summary,
      context: optionalText(2000),
      notes,
    },
  },
  family_time: {
    type: "object",
    required: ["what_happened", "who_with"],
    additionalProperties: false,
    properties: {
      what_happened: summary,
      who_with: text(500),
      location: optionalText(500),
      child_words: optionalText(4000),
      notes,
    },
  },
};

export function schemaFor(type: RecordType): JsonSchema {
  return recordSchemas[type];
}
