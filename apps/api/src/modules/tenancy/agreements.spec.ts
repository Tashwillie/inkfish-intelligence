import { describe, expect, it } from "vitest";
import { agreementGate } from "./agreements";

describe("agreement gate", () => {
  const now = new Date("2026-12-01T12:00:00.000Z");

  it("stays closed until a signature date is recorded", () => {
    expect(agreementGate({ signedAt: null, expiresAt: null }, now)).toBe("closed");
  });

  it("opens after a signature and closes again once it expires", () => {
    expect(agreementGate({ signedAt: "2026-01-01T00:00:00.000Z", expiresAt: null }, now)).toBe("open");
    expect(
      agreementGate({ signedAt: "2026-01-01T00:00:00.000Z", expiresAt: "2026-06-01T00:00:00.000Z" }, now),
    ).toBe("closed");
  });
});
