// T-021. FR-REC-1.

export const RECORD_TYPES = [
  "daily_log",
  "incident",
  "physical_intervention",
  "missing_episode",
  "medication_event",
  "key_work",
  "education",
  "health",
  "complaint",
  "handover",
  "voice_of_child",
  "family_time",
  "safeguarding_concern",
] as const;

export type RecordType = (typeof RECORD_TYPES)[number];

export const RECORD_STATUSES = ["draft", "submitted", "signed"] as const;
export type RecordStatus = (typeof RECORD_STATUSES)[number];

export const STANDARD_CODES = ["QS1", "QS2", "QS3", "QS4", "QS5", "QS6", "QS7", "QS8", "QS9"] as const;
export type StandardCode = (typeof STANDARD_CODES)[number];

export function isRecordType(value: string): value is RecordType {
  return (RECORD_TYPES as readonly string[]).includes(value);
}

export function isStandardCode(value: string): value is StandardCode {
  return (STANDARD_CODES as readonly string[]).includes(value);
}
