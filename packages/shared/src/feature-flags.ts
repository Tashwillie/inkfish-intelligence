// DECISION-9. Digital MAR without barcode or NFC until clinical risk review and RI sign-off.
// Off in production unless FEATURE_MEDICATION_MAR=true. On in local and test by default.

export function isMedicationMarEnabled(
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
): boolean {
  const raw = env.FEATURE_MEDICATION_MAR;
  if (raw === "true") return true;
  if (raw === "false") return false;
  return env.NODE_ENV !== "production";
}
