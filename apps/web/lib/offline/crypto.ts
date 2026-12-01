// T-026. FR-REC-4. DECISION-8.
// Offline drafts are encrypted on the device with a key derived for the signed-in person.

function subtle(): SubtleCrypto {
  const api = globalThis.crypto?.subtle;
  if (!api) throw new Error("Web Crypto is not available.");
  return api;
}

export async function importDraftKey(material: string): Promise<CryptoKey> {
  const bytes = base64UrlToBytes(material);
  return subtle().importKey("raw", bytesToBuffer(bytes), { name: "AES-GCM" }, false, [
    "encrypt",
    "decrypt",
  ]);
}

export async function encryptJson(value: unknown, key: CryptoKey): Promise<string> {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const plain = new TextEncoder().encode(JSON.stringify(value));
  const cipher = await subtle().encrypt({ name: "AES-GCM", iv }, key, plain);
  return JSON.stringify({
    iv: bytesToBase64Url(iv),
    ct: bytesToBase64Url(new Uint8Array(cipher)),
  });
}

export async function decryptJson<T>(sealed: string, key: CryptoKey): Promise<T> {
  const parsed: unknown = JSON.parse(sealed);
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("Draft payload is damaged.");
  }
  const record = parsed as Record<string, unknown>;
  if (typeof record.iv !== "string" || typeof record.ct !== "string") {
    throw new Error("Draft payload is damaged.");
  }
  const iv = base64UrlToBytes(record.iv);
  const ct = base64UrlToBytes(record.ct);
  const plain = await subtle().decrypt({ name: "AES-GCM", iv: bytesToBuffer(iv) }, key, bytesToBuffer(ct));
  return JSON.parse(new TextDecoder().decode(plain)) as T;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function base64UrlToBytes(value: string): Uint8Array {
  const padded = value.replaceAll("-", "+").replaceAll("_", "/");
  const pad = padded.length % 4 === 0 ? "" : "=".repeat(4 - (padded.length % 4));
  const binary = atob(padded + pad);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function bytesToBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}
