import { describe, expect, it } from "vitest";
import {
  blindIndex,
  decryptUtf8,
  encryptSearchable,
  encryptUtf8,
  generateFieldKey,
  masterWrappingKey,
  newTenantKeyMaterial,
  openTenantKeys,
  unwrapKey,
  wrapKey,
} from "./field-crypto";

describe("field encryption", () => {
  it("wraps and unwraps a per-tenant data key", () => {
    const master = masterWrappingKey();
    const dataKey = generateFieldKey();
    const roundTrip = unwrapKey(wrapKey(dataKey, master), master);
    expect(roundTrip.equals(dataKey)).toBe(true);
  });

  it("round-trips plaintext without leaving it in the ciphertext", () => {
    const dataKey = generateFieldKey();
    const plaintext = "Jordan Blake";
    const payload = encryptUtf8(plaintext, dataKey);
    expect(payload.includes(Buffer.from(plaintext, "utf8"))).toBe(false);
    expect(decryptUtf8(payload, dataKey)).toBe(plaintext);
  });

  it("matches a blind index only for the same normalised value", () => {
    const keys = openTenantKeys(newTenantKeyMaterial());
    const first = encryptSearchable("  Amira Cole ", keys);
    const second = blindIndex("amira cole", keys.blindKey);
    const other = blindIndex("other child", keys.blindKey);
    expect(first.blind.equals(second)).toBe(true);
    expect(first.blind.equals(other)).toBe(false);
    expect(decryptUtf8(first.ciphertext, keys.dataKey)).toBe("  Amira Cole ");
  });
});
