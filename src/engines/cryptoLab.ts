export interface DecodedJwt {
  validFormat: boolean;
  header: Record<string, unknown> | null;
  payload: Record<string, unknown> | null;
  signature: string;
  rawHeader: string;
  rawPayload: string;
  isExpired: boolean | null;
  expiresAtIso: string | null;
  issuedAtIso: string | null;
  error: string | null;
}

export interface PasswordEntropyReport {
  length: number;
  charsetSize: number;
  entropyBits: number;
  tier: 'CRITICAL' | 'WEAK' | 'MODERATE' | 'STRONG' | 'FORT_KNOX';
  hasLower: boolean;
  hasUpper: boolean;
  hasDigit: boolean;
  hasSymbol: boolean;
  warnings: string[];
  crackTimeOnline100ps: string;
  crackTimeBcrypt10kps: string;
  crackTimeGpu10Bps: string;
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export function base64Encode(text: string): string {
  return bytesToBase64(new TextEncoder().encode(text));
}

export function base64Decode(b64: string): string {
  const clean = b64.replace(/\s+/g, '');
  return new TextDecoder().decode(base64ToBytes(clean));
}

export function base64UrlEncodeBytes(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

export function base64UrlEncode(text: string): string {
  return base64UrlEncodeBytes(new TextEncoder().encode(text));
}

export function base64UrlDecodeBytes(b64url: string): Uint8Array {
  let padded = b64url.replace(/-/g, '+').replace(/_/g, '/');
  while (padded.length % 4 !== 0) padded += '=';
  return base64ToBytes(padded);
}

export function base64UrlDecode(b64url: string): string {
  return new TextDecoder().decode(base64UrlDecodeBytes(b64url));
}

function toHex(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function computeHash(
  algorithm: 'SHA-256' | 'SHA-512',
  text: string,
): Promise<string> {
  const data = new TextEncoder().encode(text);
  const digest = await globalThis.crypto.subtle.digest(algorithm, data);
  return toHex(digest);
}

export async function computeHmacSha256Raw(
  message: string,
  secret: string,
): Promise<Uint8Array> {
  const enc = new TextEncoder();
  const key = await globalThis.crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await globalThis.crypto.subtle.sign('HMAC', key, enc.encode(message));
  return new Uint8Array(sig);
}

export async function computeHmacSha256Hex(
  message: string,
  secret: string,
): Promise<string> {
  const bytes = await computeHmacSha256Raw(message, secret);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function signJwtHs256(
  headerObj: Record<string, unknown>,
  payloadObj: Record<string, unknown>,
  secret: string,
): Promise<string> {
  const normalizedHeader = { alg: 'HS256', typ: 'JWT', ...headerObj };
  const encodedHeader = base64UrlEncode(JSON.stringify(normalizedHeader));
  const encodedPayload = base64UrlEncode(JSON.stringify(payloadObj));
  const signingInput = `${encodedHeader}.${encodedPayload}`;
  const sigBytes = await computeHmacSha256Raw(signingInput, secret);
  const encodedSig = base64UrlEncodeBytes(sigBytes);
  return `${signingInput}.${encodedSig}`;
}

export async function verifyJwtHs256(token: string, secret: string): Promise<boolean> {
  const parts = token.trim().split('.');
  if (parts.length !== 3) return false;
  const [h, p, s] = parts;
  const expectedBytes = await computeHmacSha256Raw(`${h}.${p}`, secret);
  const expectedB64 = base64UrlEncodeBytes(expectedBytes);
  // Constant-time-like comparison
  if (expectedB64.length !== s.length) return false;
  let diff = 0;
  for (let i = 0; i < s.length; i++) {
    diff |= expectedB64.charCodeAt(i) ^ s.charCodeAt(i);
  }
  return diff === 0;
}

export function decodeJwt(token: string): DecodedJwt {
  const parts = token.trim().split('.');
  if (parts.length !== 3) {
    return {
      validFormat: false,
      header: null,
      payload: null,
      signature: '',
      rawHeader: '',
      rawPayload: '',
      isExpired: null,
      expiresAtIso: null,
      issuedAtIso: null,
      error: 'JWT must have exactly 3 dot-separated segments (header.payload.signature).',
    };
  }

  try {
    const rawHeader = base64UrlDecode(parts[0]);
    const rawPayload = base64UrlDecode(parts[1]);
    const header = JSON.parse(rawHeader) as Record<string, unknown>;
    const payload = JSON.parse(rawPayload) as Record<string, unknown>;

    const exp = typeof payload.exp === 'number' ? payload.exp : null;
    const iat = typeof payload.iat === 'number' ? payload.iat : null;
    const nowSec = Math.floor(Date.now() / 1000);

    return {
      validFormat: true,
      header,
      payload,
      signature: parts[2],
      rawHeader,
      rawPayload,
      isExpired: exp !== null ? exp < nowSec : null,
      expiresAtIso: exp !== null ? new Date(exp * 1000).toISOString() : null,
      issuedAtIso: iat !== null ? new Date(iat * 1000).toISOString() : null,
      error: null,
    };
  } catch (err) {
    return {
      validFormat: false,
      header: null,
      payload: null,
      signature: parts[2] ?? '',
      rawHeader: '',
      rawPayload: '',
      isExpired: null,
      expiresAtIso: null,
      issuedAtIso: null,
      error: err instanceof Error ? err.message : 'Unable to decode Base64URL JSON segments.',
    };
  }
}

export function generateUuidV4(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant RFC 4122
  return formatUuidBytes(bytes);
}

/**
 * RFC 9562 UUID v7: 48-bit Unix epoch milliseconds (sortable) + version 7 + variant 10xx + random bits.
 */
export function generateUuidV7(timestampMs: number = Date.now()): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);

  const ts = BigInt(Math.max(0, Math.floor(timestampMs)));
  bytes[0] = Number((ts >> 40n) & 0xffn);
  bytes[1] = Number((ts >> 32n) & 0xffn);
  bytes[2] = Number((ts >> 24n) & 0xffn);
  bytes[3] = Number((ts >> 16n) & 0xffn);
  bytes[4] = Number((ts >> 8n) & 0xffn);
  bytes[5] = Number(ts & 0xffn);

  bytes[6] = (bytes[6] & 0x0f) | 0x70; // version 7
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant 10xx
  return formatUuidBytes(bytes);
}

function formatUuidBytes(bytes: Uint8Array): string {
  const hex = Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function formatDurationSeconds(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0.001) return '< 1 ms';
  if (seconds < 1) return `${Math.round(seconds * 1000)} ms`;
  if (seconds < 60) return `${seconds.toFixed(1)} sec`;
  if (seconds < 3600) return `${(seconds / 60).toFixed(1)} min`;
  if (seconds < 86400) return `${(seconds / 3600).toFixed(1)} hrs`;
  const days = seconds / 86400;
  if (days < 365) return `${days.toFixed(1)} days`;
  const years = days / 365.25;
  if (years < 1_000) return `${years.toFixed(1)} yrs`;
  if (years < 1_000_000) return `${(years / 1_000).toFixed(1)}K yrs`;
  if (years < 1_000_000_000) return `${(years / 1_000_000).toFixed(1)}M yrs`;
  if (years < 1e12) return `${(years / 1e9).toFixed(1)}B yrs`;
  return '> 1T yrs (heat death)';
}

export function analyzePasswordEntropy(password: string): PasswordEntropyReport {
  const length = password.length;
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasDigit = /\d/.test(password);
  const hasSymbol = /[^A-Za-z0-9]/.test(password);

  let charsetSize = 0;
  if (hasLower) charsetSize += 26;
  if (hasUpper) charsetSize += 26;
  if (hasDigit) charsetSize += 10;
  if (hasSymbol) charsetSize += 32;

  const warnings: string[] = [];
  if (length < 12) warnings.push('Below 12-character minimum enterprise policy.');
  if (/(.)\1{2,}/.test(password)) warnings.push('Contains 3+ repeated consecutive characters.');
  if (/(0123|1234|2345|3456|abcd|qwerty|password|admin)/i.test(password)) {
    warnings.push('Contains predictable keyboard or dictionary sequence.');
  }

  let rawEntropy = length > 0 && charsetSize > 0 ? length * Math.log2(charsetSize) : 0;
  if (warnings.length > 0) {
    rawEntropy = Math.max(0, rawEntropy - warnings.length * 10);
  }
  const entropyBits = Number(rawEntropy.toFixed(1));

  // Average guesses = 2^(entropy - 1)
  const avgGuesses = entropyBits > 0 ? Math.pow(2, Math.min(entropyBits - 1, 160)) : 0;

  let tier: PasswordEntropyReport['tier'] = 'CRITICAL';
  if (entropyBits >= 95) tier = 'FORT_KNOX';
  else if (entropyBits >= 72) tier = 'STRONG';
  else if (entropyBits >= 50) tier = 'MODERATE';
  else if (entropyBits >= 30) tier = 'WEAK';

  return {
    length,
    charsetSize,
    entropyBits,
    tier,
    hasLower,
    hasUpper,
    hasDigit,
    hasSymbol,
    warnings,
    crackTimeOnline100ps: formatDurationSeconds(avgGuesses / 100),
    crackTimeBcrypt10kps: formatDurationSeconds(avgGuesses / 10_000),
    crackTimeGpu10Bps: formatDurationSeconds(avgGuesses / 10_000_000_000),
  };
}
