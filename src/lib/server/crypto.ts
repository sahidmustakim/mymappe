import "server-only";
import { env } from "./config";

/*
 * AES-256-GCM with the Web Crypto API.
 * - ENCRYPTION_KEY (32 random bytes, base64) protects data at rest, such as the Google refresh token.
 * - AUTH_SECRET is stretched with HKDF into a separate key that seals the session cookie.
 * Output format: "v1.<iv>.<ciphertext>" in base64url. GCM also authenticates, so tampering is detected.
 */

const enc = new TextEncoder();
const dec = new TextDecoder();

export function b64url(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString("base64url");
}
function fromB64url(s: string): Uint8Array<ArrayBuffer> {
  return new Uint8Array(Buffer.from(s, "base64url"));
}

let dataKey: Promise<CryptoKey> | null = null;
let sessionKey: Promise<CryptoKey> | null = null;

function getDataKey() {
  dataKey ??= (async () => {
    const raw = new Uint8Array(Buffer.from(env("ENCRYPTION_KEY"), "base64"));
    if (raw.length !== 32) throw new Error("ENCRYPTION_KEY must be 32 bytes, base64 encoded (openssl rand -base64 32)");
    return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
  })();
  return dataKey;
}

function getSessionKey() {
  sessionKey ??= (async () => {
    const base = await crypto.subtle.importKey("raw", enc.encode(env("AUTH_SECRET")), "HKDF", false, ["deriveKey"]);
    return crypto.subtle.deriveKey(
      { name: "HKDF", hash: "SHA-256", salt: enc.encode("mappe"), info: enc.encode("session-cookie-v1") },
      base,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"],
    );
  })();
  return sessionKey;
}

async function seal(key: CryptoKey, text: string): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, enc.encode(text)));
  return `v1.${b64url(iv)}.${b64url(ct)}`;
}

async function open(key: CryptoKey, sealed: string): Promise<string | null> {
  const [v, iv, ct] = sealed.split(".");
  if (v !== "v1" || !iv || !ct) return null;
  try {
    return dec.decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64url(iv) }, key, fromB64url(ct)));
  } catch {
    return null;
  }
}

export const encrypt = async (text: string) => seal(await getDataKey(), text);
export const decrypt = async (sealed: string) => open(await getDataKey(), sealed);

export async function sealJson(value: unknown): Promise<string> {
  return seal(await getSessionKey(), JSON.stringify(value));
}
export async function openJson<T>(sealed: string | undefined): Promise<T | null> {
  if (!sealed) return null;
  const text = await open(await getSessionKey(), sealed);
  if (!text) return null;
  try {
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

export function randomToken(bytes = 32): string {
  return b64url(crypto.getRandomValues(new Uint8Array(bytes)));
}

export async function sha256(text: string): Promise<string> {
  return b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", enc.encode(text))));
}
