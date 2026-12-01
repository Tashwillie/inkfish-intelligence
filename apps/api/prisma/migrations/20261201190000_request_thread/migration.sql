-- T-084. FR-COM-2.
-- A request and the home's reply are separate rows on the same pack.
-- This is not the placement referral pipeline.

ALTER TABLE commissioner_request
  ADD COLUMN kind text NOT NULL DEFAULT 'request';

ALTER TABLE commissioner_request
  ADD CONSTRAINT commissioner_request_kind CHECK (kind IN ('request', 'response'));
