import { describe, expect, it } from "vitest";
import { nextAttemptAt, signWebhook } from "./outbox";

describe("webhook signing", () => {
  it("signs the timestamp and body and backs off", () => {
    const now = new Date("2026-12-01T00:00:00.000Z");
    const signature = signWebhook("secret", now.toISOString(), "{\"id\":\"1\"}");
    expect(signature).toHaveLength(64);
    expect(signWebhook("secret", now.toISOString(), "{\"id\":\"1\"}")).toBe(signature);
    expect(nextAttemptAt(1, now).toISOString()).toBe("2026-12-01T00:02:00.000Z");
    expect(nextAttemptAt(3, now).toISOString()).toBe("2026-12-01T00:08:00.000Z");
  });
});
