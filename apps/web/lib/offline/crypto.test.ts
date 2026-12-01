import { describe, expect, it } from "vitest";
import { decryptJson, encryptJson, importDraftKey } from "./crypto";

describe("offline draft crypto", () => {
  it("round-trips a sealed draft payload", async () => {
    // 32-byte key material as base64url
    const material = Buffer.from("inkfish-local-field-enc-key-0001").toString("base64url");
    const key = await importDraftKey(material);
    const sealed = await encryptJson({ whatHappened: "Tea in the garden." }, key);
    const opened = await decryptJson<{ whatHappened: string }>(sealed, key);
    expect(opened.whatHappened).toBe("Tea in the garden.");
    expect(sealed).not.toContain("Tea in the garden.");
  });
});
