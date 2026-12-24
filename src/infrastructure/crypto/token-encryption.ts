/**
 * AES-256-GCM token encryption using Web Crypto so it runs on Cloudflare Workers.
 * Ciphertext format: `<iv-hex>:<ciphertext-hex>:<tag-hex>`
 */

const IV_LENGTH = 12;

function hexToBytes(hex: string): Uint8Array<ArrayBuffer> {
  if (hex.length % 2 !== 0) throw new Error("Invalid hex");
  const out = new Uint8Array(hex.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function bytesToHex(bytes: Uint8Array): string {
  return [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function importKey(hexKey: string): Promise<CryptoKey> {
  if (!/^[0-9a-fA-F]{64}$/.test(hexKey)) {
    throw new Error("ENCRYPTION_KEY must be 64 hex characters (32 bytes)");
  }
  return crypto.subtle.importKey("raw", hexToBytes(hexKey), "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);
}

export async function encryptSecret(plaintext: string, hexKey: string): Promise<string> {
  const key = await importKey(hexKey);
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const encoded = new TextEncoder().encode(plaintext);
  const cipherBuf = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoded);
  const cipherBytes = new Uint8Array(cipherBuf);
  const tag = cipherBytes.slice(cipherBytes.length - 16);
  const ciphertext = cipherBytes.slice(0, cipherBytes.length - 16);
  return `${bytesToHex(iv)}:${bytesToHex(ciphertext)}:${bytesToHex(tag)}`;
}

export async function decryptSecret(payload: string, hexKey: string): Promise<string> {
  const parts = payload.split(":");
  if (parts.length !== 3) throw new Error("Encrypted token has unrecognised format");
  const [ivHex, ctHex, tagHex] = parts;
  const key = await importKey(hexKey);
  const iv = hexToBytes(ivHex!);
  const ciphertext = hexToBytes(ctHex!);
  const tag = hexToBytes(tagHex!);
  const combined = new Uint8Array(ciphertext.length + tag.length);
  combined.set(ciphertext, 0);
  combined.set(tag, ciphertext.length);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, combined.buffer);
  return new TextDecoder().decode(plain);
}

export { hmacSha256Hex, sha256Hex, timingSafeEqual } from "../../shared/webhook-crypto";
