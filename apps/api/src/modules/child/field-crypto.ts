// T-020. FR-CHD-3. DECISION-7.
// Application-level envelope encryption. Local wrapping uses
// FIELD_ENCRYPTION_DEV_KEY. Deployed environments use KMS for the same wrap
// step. The database never sees plaintext identifiers or the master key.

import { createCipheriv, createDecipheriv, createHmac, randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

const algorithm = "aes-256-gcm";
const ivLength = 12;
const tagLength = 16;
const keyLength = 32;
const version = 1;

export type TenantFieldKeys = {
  dataKey: Buffer;
  blindKey: Buffer;
  keyVersion: number;
};

export type EncryptedField = {
  ciphertext: Buffer;
  blind: Buffer;
};

export function masterWrappingKey(): Buffer {
  const raw = process.env.FIELD_ENCRYPTION_DEV_KEY?.trim() || envFromFiles("FIELD_ENCRYPTION_DEV_KEY");
  if (!raw) {
    throw new Error("FIELD_ENCRYPTION_DEV_KEY is not set.");
  }
  const key = Buffer.from(raw, "base64");
  if (key.length !== keyLength) {
    throw new Error("FIELD_ENCRYPTION_DEV_KEY must decode to 32 bytes.");
  }
  return key;
}

export function generateFieldKey(): Buffer {
  return randomBytes(keyLength);
}

export function wrapKey(plainKey: Buffer, wrappingKey: Buffer = masterWrappingKey()): Buffer {
  assertKey(plainKey, "data key");
  assertKey(wrappingKey, "wrapping key");
  const iv = randomBytes(ivLength);
  const cipher = createCipheriv(algorithm, wrappingKey, iv);
  const encrypted = Buffer.concat([cipher.update(plainKey), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([Buffer.from([version]), iv, tag, encrypted]);
}

export function unwrapKey(wrapped: Buffer, wrappingKey: Buffer = masterWrappingKey()): Buffer {
  assertKey(wrappingKey, "wrapping key");
  const parts = splitPayload(wrapped);
  const decipher = createDecipheriv(algorithm, wrappingKey, parts.iv);
  decipher.setAuthTag(parts.tag);
  return Buffer.concat([decipher.update(parts.ciphertext), decipher.final()]);
}

export function encryptUtf8(plaintext: string, dataKey: Buffer): Buffer {
  assertKey(dataKey, "data key");
  const iv = randomBytes(ivLength);
  const cipher = createCipheriv(algorithm, dataKey, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return Buffer.concat([Buffer.from([version]), iv, tag, encrypted]);
}

export function decryptUtf8(payload: Buffer, dataKey: Buffer): string {
  assertKey(dataKey, "data key");
  const parts = splitPayload(payload);
  const decipher = createDecipheriv(algorithm, dataKey, parts.iv);
  decipher.setAuthTag(parts.tag);
  return Buffer.concat([decipher.update(parts.ciphertext), decipher.final()]).toString("utf8");
}

/** Exact-match blind index. Values are trimmed and lower-cased before hashing. */
export function blindIndex(value: string, blindKey: Buffer): Buffer {
  assertKey(blindKey, "blind key");
  return createHmac("sha256", blindKey).update(normalise(value), "utf8").digest();
}

export function encryptSearchable(plaintext: string, keys: TenantFieldKeys): EncryptedField {
  return {
    ciphertext: encryptUtf8(plaintext, keys.dataKey),
    blind: blindIndex(plaintext, keys.blindKey),
  };
}

export function openTenantKeys(row: {
  wrappedDataKey: Buffer;
  wrappedBlindKey: Buffer;
  keyVersion: number;
}): TenantFieldKeys {
  return {
    dataKey: unwrapKey(row.wrappedDataKey),
    blindKey: unwrapKey(row.wrappedBlindKey),
    keyVersion: row.keyVersion,
  };
}

export function newTenantKeyMaterial(): {
  dataKey: Buffer;
  blindKey: Buffer;
  wrappedDataKey: Buffer;
  wrappedBlindKey: Buffer;
  keyVersion: number;
} {
  const dataKey = generateFieldKey();
  const blindKey = generateFieldKey();
  return {
    dataKey,
    blindKey,
    wrappedDataKey: wrapKey(dataKey),
    wrappedBlindKey: wrapKey(blindKey),
    keyVersion: 1,
  };
}

function normalise(value: string): string {
  return value.trim().toLowerCase();
}

function assertKey(key: Buffer, label: string) {
  if (key.length !== keyLength) {
    throw new Error(`The ${label} must be ${keyLength} bytes.`);
  }
}

function splitPayload(payload: Buffer): { iv: Buffer; tag: Buffer; ciphertext: Buffer } {
  if (payload.length < 1 + ivLength + tagLength + 1) {
    throw new Error("Encrypted payload is too short.");
  }
  if (payload[0] !== version) {
    throw new Error("Encrypted payload version is not supported.");
  }
  const iv = payload.subarray(1, 1 + ivLength);
  const tag = payload.subarray(1 + ivLength, 1 + ivLength + tagLength);
  const ciphertext = payload.subarray(1 + ivLength + tagLength);
  return { iv, tag, ciphertext };
}

function envFromFiles(name: string): string | undefined {
  let directory = process.cwd();
  for (let depth = 0; depth < 5; depth += 1) {
    for (const file of [".env", ".env.example"]) {
      const fullPath = path.join(directory, file);
      if (!existsSync(fullPath)) continue;
      const line = readFileSync(fullPath, "utf8")
        .split(/\r?\n/)
        .find((entry) => entry.startsWith(`${name}=`));
      if (line) {
        const value = line.slice(name.length + 1).trim();
        if (value) return value;
      }
    }
    directory = path.dirname(directory);
  }
  return undefined;
}
