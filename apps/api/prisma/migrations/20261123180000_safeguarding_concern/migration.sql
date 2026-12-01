-- T-031. FR-REC-1, FR-REC-9. Safeguarding concerns alongside complaints.

ALTER TABLE care_record DROP CONSTRAINT care_record_type;

ALTER TABLE care_record ADD CONSTRAINT care_record_type CHECK (type IN (
  'daily_log',
  'incident',
  'physical_intervention',
  'missing_episode',
  'medication_event',
  'key_work',
  'education',
  'health',
  'complaint',
  'handover',
  'voice_of_child',
  'family_time',
  'safeguarding_concern'
));
