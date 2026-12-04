import { bytesToBase64, bytesToHex } from './base64HexCodecEngine';

export type WebCryptoHashAlg = 'SHA-256' | 'SHA-384' | 'SHA-512';

export interface MultiDigestResult {
  inputBytes: number;
  sha256Hex: string;
  sha384Hex: string;
  sha512Hex: string;
  sha256Base64: string;
  sha384Base64: string;
  sha512Base64: string;
  sriSha256: string;
  sriSha384: string;
  sriSha512: string;
  scriptTagHtml: string;
}

export interface HmacWorkbenchResult {
  algorithm: WebCryptoHashAlg;
  hex: string;
  base64: string;
  headerFormat: string;
}

export interface UuidV7Entry {
  uuid: string;
  timestampMs: number;
  isoTimestamp: string;
  version: number;
  variant: string;
}

function getSubtle(): SubtleCrypto {
  if (typeof globalThis.crypto?.subtle === 'undefined') {
    throw new Error('WebCrypto SubtleCrypto is unavailable in this environment');
  }
  return globalThis.crypto.subtle;
}

export async function digestBytes(alg: WebCryptoHashAlg, data: Uint8Array): Promise<Uint8Array> {
  const subtle = getSubtle();
  const copy = new Uint8Array(data.byteLength);
  copy.set(data);
  const buf = await subtle.digest(alg, copy);
  return new Uint8Array(buf);
}

export async function computeAllDigestsAndSri(
  input: string,
  assetUrl = 'https://cdn.example.com/sdk/tvt-v5.min.js',
): Promise<MultiDigestResult> {
  const bytes = new TextEncoder().encode(input);
  const [b256, b384, b512] = await Promise.all([
    digestBytes('SHA-256', bytes),
    digestBytes('SHA-384', bytes),
    digestBytes('SHA-512', bytes),
  ]);

  const sha256Base64 = bytesToBase64(b256);
  const sha384Base64 = bytesToBase64(b384);
  const sha512Base64 = bytesToBase64(b512);
  const sriSha384 = `sha384-${sha384Base64}`;

  return {
    inputBytes: bytes.byteLength,
    sha256Hex: bytesToHex(b256),
    sha384Hex: bytesToHex(b384),
    sha512Hex: bytesToHex(b512),
    sha256Base64,
    sha384Base64,
    sha512Base64,
    sriSha256: `sha256-${sha256Base64}`,
    sriSha384,
    sriSha512: `sha512-${sha512Base64}`,
    scriptTagHtml: `<script src="${assetUrl}" integrity="${sriSha384}" crossorigin="anonymous"></script>`,
  };
}

export async function computeHmacSignature(
  alg: WebCryptoHashAlg,
  message: string,
  secret: string,
): Promise<HmacWorkbenchResult> {
  const subtle = getSubtle();
  const enc = new TextEncoder();
  const keyBytes = enc.encode(secret || ' ');
  const msgBytes = enc.encode(message);

  const key = await subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: { name: alg } },
    false,
    ['sign'],
  );
  const sigBuf = await subtle.sign('HMAC', key, msgBytes);
  const sigBytes = new Uint8Array(sigBuf);
  const hex = bytesToHex(sigBytes);
  const base64 = bytesToBase64(sigBytes);
  const prefix = alg.toLowerCase().replace('-', '');

  return {
    algorithm: alg,
    hex,
    base64,
    headerFormat: `X-Signature-256: ${prefix}=${hex}`,
  };
}

export function constantTimeEqual(a: string, b: string): boolean {
  const normA = a.trim().toLowerCase();
  const normB = b.trim().toLowerCase();
  if (normA.length === 0 || normA.length !== normB.length) return false;
  let diff = 0;
  for (let i = 0; i < normA.length; i++) {
    diff |= normA.charCodeAt(i) ^ normB.charCodeAt(i);
  }
  return diff === 0;
}

export async function verifyHmacSignature(
  alg: WebCryptoHashAlg,
  message: string,
  secret: string,
  expectedHexOrBase64: string,
): Promise<boolean> {
  const actual = await computeHmacSignature(alg, message, secret);
  const cleaned = expectedHexOrBase64.trim().replace(/^(sha256|sha384|sha512)=/i, '');
  return constantTimeEqual(actual.hex, cleaned) || constantTimeEqual(actual.base64, cleaned);
}

export function generateUuidV7Batch(count = 6, baseEpochMs?: number): UuidV7Entry[] {
  const clamped = Math.max(1, Math.min(32, count));
  const startMs = baseEpochMs ?? Date.now();
  const entries: UuidV7Entry[] = [];

  for (let i = 0; i < clamped; i++) {
    const ts = startMs + i;
    const bytes = new Uint8Array(16);
    globalThis.crypto.getRandomValues(bytes);

    // 48-bit big-endian Unix timestamp in ms
    const bigTs = BigInt(ts);
    bytes[0] = Number((bigTs >> 40n) & 0xffn);
    bytes[1] = Number((bigTs >> 32n) & 0xffn);
    bytes[2] = Number((bigTs >> 24n) & 0xffn);
    bytes[3] = Number((bigTs >> 16n) & 0xffn);
    bytes[4] = Number((bigTs >> 8n) & 0xffn);
    bytes[5] = Number(bigTs & 0xffn);

    // Version 7 (0111xxxx) + monotonic sequence hint in rand_a
    bytes[6] = 0x70 | ((i >> 8) & 0x0f);
    bytes[7] = i & 0xff;
    // RFC 9562 variant 10xxxxxx
    bytes[8] = (bytes[8] & 0x3f) | 0x80;

    const hex = bytesToHex(bytes);
    const uuid = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    entries.push({
      uuid,
      timestampMs: ts,
      isoTimestamp: new Date(ts).toISOString(),
      version: 7,
      variant: 'RFC 9562 (10xx)',
    });
  }

  return entries;
}

export function decodeUuidV7Timestamp(uuid: string): { valid: boolean; timestampMs: number; iso: string } | null {
  const clean = uuid.trim().toLowerCase();
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(clean)) {
    return null;
  }
  const hex12 = clean.replace(/-/g, '').slice(0, 12);
  const ts = Number(BigInt(`0x${hex12}`));
  return {
    valid: true,
    timestampMs: ts,
    iso: new Date(ts).toISOString(),
  };
}
