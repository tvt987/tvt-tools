export type CodecInputMode = 'utf8' | 'hex' | 'base64' | 'base64url';

export interface HexDumpRow {
  offsetHex: string;
  hexLeft: string;
  hexRight: string;
  ascii: string;
  byteCount: number;
}

export interface Utf8CodepointInfo {
  char: string;
  codePointHex: string;
  utf8Hex: string;
  byteLength: number;
}

export interface ProtobufFieldPreview {
  fieldNumber: number;
  wireType: number;
  wireTypeName: string;
  rawValue: string;
}

export interface BinaryInspectionResult {
  valid: boolean;
  error?: string;
  byteLength: number;
  bytes: Uint8Array;
  utf8Text: string;
  hexSpaced: string;
  hexCompact: string;
  base64: string;
  base64Url: string;
  crc32Hex: string;
  crc32cHex: string;
  hexDumpRows: HexDumpRow[];
  codepoints: Utf8CodepointInfo[];
  protobufFields: ProtobufFieldPreview[];
}

export interface VarintResult {
  valid: boolean;
  error?: string;
  unsignedValue: string;
  signedZigZag: string;
  varintHex: string;
  zigzagVarintHex: string;
  bytesUsed: number;
  bitLayout: string[];
}

const CRC32_TABLE = buildCrcTable(0xedb88320);
const CRC32C_TABLE = buildCrcTable(0x82f63b78);

function buildCrcTable(poly: number): Uint32Array {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? (poly ^ (c >>> 1)) >>> 0 : (c >>> 1) >>> 0;
    }
    table[i] = c >>> 0;
  }
  return table;
}

export function computeCrc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (~crc) >>> 0;
}

export function computeCrc32c(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32C_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (~crc) >>> 0;
}

export function bytesToHex(bytes: Uint8Array, separator = ''): string {
  const out: string[] = [];
  for (let i = 0; i < bytes.length; i++) {
    out.push(bytes[i].toString(16).padStart(2, '0'));
  }
  return out.join(separator);
}

export function hexToBytes(hex: string): Uint8Array | null {
  const clean = hex.replace(/0x/gi, '').replace(/[\s:,-]/g, '');
  if (clean.length === 0) return new Uint8Array(0);
  if (clean.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(clean)) return null;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

const B64_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export function bytesToBase64(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i];
    const hasB = i + 1 < bytes.length;
    const hasC = i + 2 < bytes.length;
    const b = hasB ? bytes[i + 1] : 0;
    const c = hasC ? bytes[i + 2] : 0;
    const triple = (a << 16) | (b << 8) | c;
    out += B64_CHARS[(triple >> 18) & 63];
    out += B64_CHARS[(triple >> 12) & 63];
    out += hasB ? B64_CHARS[(triple >> 6) & 63] : '=';
    out += hasC ? B64_CHARS[triple & 63] : '=';
  }
  return out;
}

export function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function base64ToBytes(input: string): Uint8Array | null {
  let clean = input.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
  if (clean.length === 0) return new Uint8Array(0);
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean)) return null;
  while (clean.length % 4 !== 0) clean += '=';

  const pad = clean.endsWith('==') ? 2 : clean.endsWith('=') ? 1 : 0;
  const outLen = (clean.length / 4) * 3 - pad;
  const out = new Uint8Array(outLen);
  let idx = 0;

  for (let i = 0; i < clean.length; i += 4) {
    const v0 = B64_CHARS.indexOf(clean[i]);
    const v1 = B64_CHARS.indexOf(clean[i + 1]);
    const v2 = clean[i + 2] === '=' ? 0 : B64_CHARS.indexOf(clean[i + 2]);
    const v3 = clean[i + 3] === '=' ? 0 : B64_CHARS.indexOf(clean[i + 3]);
    if (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0) return null;
    const triple = (v0 << 18) | (v1 << 12) | (v2 << 6) | v3;
    if (idx < outLen) out[idx++] = (triple >> 16) & 0xff;
    if (idx < outLen) out[idx++] = (triple >> 8) & 0xff;
    if (idx < outLen) out[idx++] = triple & 0xff;
  }
  return out;
}

export function formatHexDump(bytes: Uint8Array): HexDumpRow[] {
  const rows: HexDumpRow[] = [];
  for (let offset = 0; offset < bytes.length; offset += 16) {
    const slice = bytes.subarray(offset, Math.min(bytes.length, offset + 16));
    const left: string[] = [];
    const right: string[] = [];
    let ascii = '';

    for (let i = 0; i < 16; i++) {
      if (i < slice.length) {
        const b = slice[i];
        const hex = b.toString(16).padStart(2, '0');
        if (i < 8) left.push(hex);
        else right.push(hex);
        ascii += b >= 0x20 && b <= 0x7e ? String.fromCharCode(b) : '.';
      } else {
        if (i < 8) left.push('  ');
        else right.push('  ');
      }
    }

    rows.push({
      offsetHex: offset.toString(16).padStart(8, '0'),
      hexLeft: left.join(' '),
      hexRight: right.join(' '),
      ascii,
      byteCount: slice.length,
    });
  }
  return rows;
}

export function encodeVarint(value: bigint): Uint8Array {
  if (value < 0n) throw new Error('Unsigned varint must be >= 0');
  const out: number[] = [];
  let v = value;
  while (v >= 0x80n) {
    out.push(Number((v & 0x7fn) | 0x80n));
    v >>= 7n;
  }
  out.push(Number(v));
  return new Uint8Array(out);
}

export function decodeVarint(bytes: Uint8Array, offset = 0): { value: bigint; bytesRead: number } | null {
  let result = 0n;
  let shift = 0n;
  for (let i = offset; i < bytes.length && i < offset + 10; i++) {
    const b = bytes[i];
    result |= BigInt(b & 0x7f) << shift;
    if ((b & 0x80) === 0) {
      return { value: result, bytesRead: i - offset + 1 };
    }
    shift += 7n;
  }
  return null;
}

export function zigzagEncode(signed: bigint): bigint {
  return signed >= 0n ? signed << 1n : ((-signed) << 1n) - 1n;
}

export function zigzagDecode(unsigned: bigint): bigint {
  return (unsigned >> 1n) ^ -(unsigned & 1n);
}

export function inspectVarintNumber(inputStr: string): VarintResult {
  const clean = inputStr.trim();
  if (!/^-?\d+$/.test(clean)) {
    return {
      valid: false,
      error: 'Enter a signed or unsigned 64-bit integer (e.g. 150, -42, 300000)',
      unsignedValue: '0',
      signedZigZag: '0',
      varintHex: '',
      zigzagVarintHex: '',
      bytesUsed: 0,
      bitLayout: [],
    };
  }
  const n = BigInt(clean);
  const unsignedForStandard = n >= 0n ? n : (1n << 64n) + n;
  if (unsignedForStandard < 0n || unsignedForStandard >= (1n << 64n)) {
    return {
      valid: false,
      error: 'Integer outside 64-bit range',
      unsignedValue: '0',
      signedZigZag: '0',
      varintHex: '',
      zigzagVarintHex: '',
      bytesUsed: 0,
      bitLayout: [],
    };
  }
  const stdBytes = encodeVarint(unsignedForStandard);
  const zzVal = zigzagEncode(n);
  const zzBytes = encodeVarint(zzVal);

  return {
    valid: true,
    unsignedValue: unsignedForStandard.toString(),
    signedZigZag: zzVal.toString(),
    varintHex: bytesToHex(stdBytes, ' '),
    zigzagVarintHex: bytesToHex(zzBytes, ' '),
    bytesUsed: stdBytes.length,
    bitLayout: Array.from(stdBytes).map((b) => b.toString(2).padStart(8, '0')),
  };
}

export function decodeProtobufWirePreview(bytes: Uint8Array): ProtobufFieldPreview[] {
  const fields: ProtobufFieldPreview[] = [];
  let pos = 0;
  let guard = 0;

  while (pos < bytes.length && guard < 32) {
    guard++;
    const tag = decodeVarint(bytes, pos);
    if (!tag) break;
    pos += tag.bytesRead;
    const wireType = Number(tag.value & 7n);
    const fieldNumber = Number(tag.value >> 3n);
    if (fieldNumber <= 0 || fieldNumber > 536870911) break;

    if (wireType === 0) {
      const val = decodeVarint(bytes, pos);
      if (!val) break;
      pos += val.bytesRead;
      fields.push({
        fieldNumber,
        wireType,
        wireTypeName: 'Varint',
        rawValue: `${val.value.toString()} (zigzag: ${zigzagDecode(val.value).toString()})`,
      });
    } else if (wireType === 1) {
      if (pos + 8 > bytes.length) break;
      const chunk = bytes.subarray(pos, pos + 8);
      pos += 8;
      fields.push({
        fieldNumber,
        wireType,
        wireTypeName: '64-bit',
        rawValue: `0x${bytesToHex(chunk)}`,
      });
    } else if (wireType === 2) {
      const len = decodeVarint(bytes, pos);
      if (!len) break;
      const byteLen = Number(len.value);
      pos += len.bytesRead;
      if (byteLen < 0 || pos + byteLen > bytes.length) break;
      const chunk = bytes.subarray(pos, pos + byteLen);
      pos += byteLen;
      const text = new TextDecoder('utf-8', { fatal: false }).decode(chunk);
      const printable = /^[\x20-\x7e\u00a0-\u024f\u1e00-\u1eff]+$/.test(text);
      fields.push({
        fieldNumber,
        wireType,
        wireTypeName: 'Length-Delimited',
        rawValue: printable ? `"${text}" (${byteLen}B)` : `0x${bytesToHex(chunk, ' ')} (${byteLen}B)`,
      });
    } else if (wireType === 5) {
      if (pos + 4 > bytes.length) break;
      const chunk = bytes.subarray(pos, pos + 4);
      pos += 4;
      fields.push({
        fieldNumber,
        wireType,
        wireTypeName: '32-bit',
        rawValue: `0x${bytesToHex(chunk)}`,
      });
    } else {
      break;
    }
  }
  return pos === bytes.length ? fields : [];
}

export function inspectBinaryPayload(input: string, mode: CodecInputMode): BinaryInspectionResult {
  let bytes: Uint8Array | null = null;
  if (mode === 'utf8') {
    bytes = new TextEncoder().encode(input);
  } else if (mode === 'hex') {
    bytes = hexToBytes(input);
  } else {
    bytes = base64ToBytes(input);
  }

  if (bytes === null) {
    return {
      valid: false,
      error: mode === 'hex' ? 'Invalid hexadecimal byte stream' : 'Invalid Base64 / Base64URL payload',
      byteLength: 0,
      bytes: new Uint8Array(0),
      utf8Text: '',
      hexSpaced: '',
      hexCompact: '',
      base64: '',
      base64Url: '',
      crc32Hex: '00000000',
      crc32cHex: '00000000',
      hexDumpRows: [],
      codepoints: [],
      protobufFields: [],
    };
  }

  const utf8Text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  const crc32 = computeCrc32(bytes);
  const crc32c = computeCrc32c(bytes);

  const encoder = new TextEncoder();
  const codepoints: Utf8CodepointInfo[] = [];
  for (const ch of Array.from(utf8Text).slice(0, 48)) {
    const cp = ch.codePointAt(0) ?? 0;
    const b = encoder.encode(ch);
    codepoints.push({
      char: cp < 0x20 ? `0x${cp.toString(16).padStart(2, '0')}` : ch,
      codePointHex: `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`,
      utf8Hex: bytesToHex(b, ' '),
      byteLength: b.length,
    });
  }

  return {
    valid: true,
    byteLength: bytes.length,
    bytes,
    utf8Text,
    hexSpaced: bytesToHex(bytes, ' '),
    hexCompact: bytesToHex(bytes),
    base64: bytesToBase64(bytes),
    base64Url: bytesToBase64Url(bytes),
    crc32Hex: crc32.toString(16).toUpperCase().padStart(8, '0'),
    crc32cHex: crc32c.toString(16).toUpperCase().padStart(8, '0'),
    hexDumpRows: formatHexDump(bytes),
    codepoints,
    protobufFields: decodeProtobufWirePreview(bytes),
  };
}
