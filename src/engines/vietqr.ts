export interface VnBank {
  bin: string;
  code: string;
  shortName: string;
  name: string;
  accent: string;
}

export const VN_BANKS: readonly VnBank[] = [
  { bin: '970407', code: 'TCB', shortName: 'Techcombank', name: 'Techcombank (NHTMCP Ky Thuong VN)', accent: '#dc2626' },
  { bin: '970436', code: 'VCB', shortName: 'Vietcombank', name: 'Vietcombank (NHTMCP Ngoai Thuong VN)', accent: '#15803d' },
  { bin: '970415', code: 'ICB', shortName: 'VietinBank', name: 'VietinBank (NHTMCP Cong Thuong VN)', accent: '#0284c7' },
  { bin: '970418', code: 'BIDV', shortName: 'BIDV', name: 'BIDV (NH Dau tu va Phat trien VN)', accent: '#1d4ed8' },
  { bin: '970422', code: 'MB', shortName: 'MBBank', name: 'MBBank (NHTMCP Quan Doi)', accent: '#2563eb' },
  { bin: '970416', code: 'ACB', shortName: 'ACB', name: 'ACB (NHTMCP A Chau)', accent: '#0369a1' },
  { bin: '970432', code: 'VPB', shortName: 'VPBank', name: 'VPBank (NHTMCP Viet Nam Thinh Vuong)', accent: '#16a34a' },
  { bin: '970423', code: 'TPB', shortName: 'TPBank', name: 'TPBank (NHTMCP Tien Phong)', accent: '#7c3aed' },
  { bin: '970403', code: 'STB', shortName: 'Sacombank', name: 'Sacombank (NHTMCP Sai Gon Thuong Tin)', accent: '#0ea5e9' },
  { bin: '970441', code: 'VIB', shortName: 'VIB', name: 'VIB (NHTMCP Quoc Te VN)', accent: '#f59e0b' },
  { bin: '970437', code: 'HDB', shortName: 'HDBank', name: 'HDBank (NHTMCP Phat Trien TP.HCM)', accent: '#e11d48' },
  { bin: '970405', code: 'VBA', shortName: 'Agribank', name: 'Agribank (NH Nong Nghiep & PTNT VN)', accent: '#b91c1c' },
] as const;

export interface VietQrInput {
  bankBin: string;
  accountNumber: string;
  accountName: string;
  amount?: number;
  memo?: string;
  serviceCode?: 'QRIBFTTA' | 'QRIBFTTC';
  template?: 'compact2' | 'compact' | 'qr_only' | 'print';
}

export interface TlvNode {
  tag: string;
  length: number;
  value: string;
  label: string;
  children?: TlvNode[];
}

export interface DecodedVietQr {
  nodes: TlvNode[];
  crcProvided: string;
  crcExpected: string;
  crcValid: boolean;
  bankBin?: string;
  accountNumber?: string;
  amount?: number;
  memo?: string;
}

export interface BatchQrItem {
  orderCode: string;
  amount: number;
  memo: string;
  payload: string;
  imageUrl: string;
}

export function stripDiacriticsAscii(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .replace(/[^A-Za-z0-9\s\-_./]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function formatTlv(tag: string, value: string): string {
  const len = String(value.length).padStart(2, '0');
  return `${tag}${len}${value}`;
}

/**
 * Exact CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF, no reflection, no final XOR).
 * Standard test vector: crc16CcittFalse("123456789") === "29B1".
 */
export function crc16CcittFalse(payload: string): string {
  const bytes = new TextEncoder().encode(payload);
  let crc = 0xffff;
  for (const b of bytes) {
    crc ^= b << 8;
    for (let i = 0; i < 8; i++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function buildVietQrPayload(input: VietQrInput): string {
  const bin = input.bankBin.replace(/\D/g, '').slice(0, 6) || '970407';
  const account = input.accountNumber.replace(/[^A-Za-z0-9]/g, '').slice(0, 32);
  const serviceCode = input.serviceCode ?? 'QRIBFTTA';
  const amountNum = typeof input.amount === 'number' && Number.isFinite(input.amount) && input.amount > 0
    ? Math.round(input.amount)
    : 0;
  const cleanMemo = input.memo ? stripDiacriticsAscii(input.memo).slice(0, 50) : '';

  const beneficiary = formatTlv('00', bin) + formatTlv('01', account);
  const merchantAccountInfo =
    formatTlv('00', 'A000000727') +
    formatTlv('01', beneficiary) +
    formatTlv('02', serviceCode);

  const parts: string[] = [
    formatTlv('00', '01'),
    formatTlv('01', amountNum > 0 ? '12' : '11'),
    formatTlv('38', merchantAccountInfo),
    formatTlv('53', '704'),
  ];

  if (amountNum > 0) {
    parts.push(formatTlv('54', String(amountNum)));
  }

  parts.push(formatTlv('58', 'VN'));

  if (cleanMemo.length > 0) {
    const additionalData = formatTlv('08', cleanMemo);
    parts.push(formatTlv('62', additionalData));
  }

  const bodyWithCrcPrefix = parts.join('') + '6304';
  const crc = crc16CcittFalse(bodyWithCrcPrefix);
  return bodyWithCrcPrefix + crc;
}

const ROOT_TAG_LABELS: Record<string, string> = {
  '00': 'Payload Format Indicator (EMVCo v1)',
  '01': 'Point of Initiation Method (11=Static, 12=Dynamic)',
  '38': 'Merchant Account Info (NAPAS VietQR)',
  '52': 'Merchant Category Code',
  '53': 'Transaction Currency (704 = VND)',
  '54': 'Transaction Amount',
  '58': 'Country Code (VN)',
  '59': 'Merchant Name',
  '60': 'Merchant City',
  '62': 'Additional Data Field Template',
  '63': 'CRC16-CCITT-FALSE Checksum',
};

const TAG38_LABELS: Record<string, string> = {
  '00': 'NAPAS Globally Unique Identifier (GUID)',
  '01': 'Beneficiary Bank & Account Container',
  '02': 'Service Code (QRIBFTTA / QRIBFTTC)',
};

const TAG38_01_LABELS: Record<string, string> = {
  '00': 'Acquirer / Bank NAPAS BIN',
  '01': 'Beneficiary Account / Card Number',
};

const TAG62_LABELS: Record<string, string> = {
  '01': 'Bill Number',
  '05': 'Reference Label',
  '07': 'Terminal Label',
  '08': 'Purpose of Transaction (Transfer Memo)',
};

function parseTlvLayer(raw: string, labelMap: Record<string, string>): TlvNode[] {
  const nodes: TlvNode[] = [];
  let cursor = 0;
  while (cursor + 4 <= raw.length) {
    const tag = raw.slice(cursor, cursor + 2);
    const lenStr = raw.slice(cursor + 2, cursor + 4);
    const length = Number.parseInt(lenStr, 10);
    if (!Number.isFinite(length) || length < 0 || cursor + 4 + length > raw.length) {
      break;
    }
    const value = raw.slice(cursor + 4, cursor + 4 + length);
    nodes.push({
      tag,
      length,
      value,
      label: labelMap[tag] ?? `EMV Tag ${tag}`,
    });
    cursor += 4 + length;
  }
  return nodes;
}

export function decodeEmvTlv(payload: string): DecodedVietQr {
  const trimmed = payload.trim();
  const rootNodes = parseTlvLayer(trimmed, ROOT_TAG_LABELS);

  let bankBin: string | undefined;
  let accountNumber: string | undefined;
  let amount: number | undefined;
  let memo: string | undefined;
  let crcProvided = '';

  for (const node of rootNodes) {
    if (node.tag === '38') {
      const subNodes = parseTlvLayer(node.value, TAG38_LABELS);
      for (const sub of subNodes) {
        if (sub.tag === '01') {
          sub.children = parseTlvLayer(sub.value, TAG38_01_LABELS);
          for (const leaf of sub.children) {
            if (leaf.tag === '00') bankBin = leaf.value;
            if (leaf.tag === '01') accountNumber = leaf.value;
          }
        }
      }
      node.children = subNodes;
    } else if (node.tag === '62') {
      node.children = parseTlvLayer(node.value, TAG62_LABELS);
      const memoNode = node.children.find((c) => c.tag === '08');
      if (memoNode) memo = memoNode.value;
    } else if (node.tag === '54') {
      const parsed = Number(node.value);
      if (Number.isFinite(parsed)) amount = parsed;
    } else if (node.tag === '63') {
      crcProvided = node.value.toUpperCase();
    }
  }

  const crcIndex = trimmed.lastIndexOf('6304');
  const crcExpected =
    crcIndex >= 0 ? crc16CcittFalse(trimmed.slice(0, crcIndex + 4)) : '';
  const crcValid = crcExpected.length === 4 && crcProvided === crcExpected;

  return {
    nodes: rootNodes,
    crcProvided,
    crcExpected,
    crcValid,
    bankBin,
    accountNumber,
    amount,
    memo,
  };
}

export function buildVietQrImageUrl(input: VietQrInput): string {
  const bin = input.bankBin.replace(/\D/g, '').slice(0, 6) || '970407';
  const account = input.accountNumber.replace(/[^A-Za-z0-9]/g, '');
  const template = input.template ?? 'compact2';
  const params = new URLSearchParams();
  if (input.amount && input.amount > 0) {
    params.set('amount', String(Math.round(input.amount)));
  }
  if (input.memo && input.memo.trim().length > 0) {
    params.set('addInfo', stripDiacriticsAscii(input.memo).slice(0, 50));
  }
  if (input.accountName && input.accountName.trim().length > 0) {
    params.set('accountName', stripDiacriticsAscii(input.accountName).toUpperCase());
  }
  const qs = params.toString();
  return `https://img.vietqr.io/image/${bin}-${account}-${template}.png${qs ? `?${qs}` : ''}`;
}

export function parseBatchCsvLines(
  csvText: string,
  bankBin: string,
  accountNumber: string,
  accountName: string,
): BatchQrItem[] {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'));

  const results: BatchQrItem[] = [];
  for (const line of lines) {
    const cols = line.split(/[,;\t]/).map((c) => c.trim());
    if (cols.length < 2) continue;
    const orderCode = cols[0];
    if (/^ordercode$/i.test(orderCode)) continue;
    const amount = Number(cols[1].replace(/[^0-9.]/g, ''));
    if (!Number.isFinite(amount) || amount <= 0) continue;
    const memo = cols[2] ? `${orderCode} ${cols[2]}` : `TT ${orderCode}`;
    const input: VietQrInput = {
      bankBin,
      accountNumber,
      accountName,
      amount: Math.round(amount),
      memo,
    };
    results.push({
      orderCode,
      amount: Math.round(amount),
      memo: stripDiacriticsAscii(memo).slice(0, 50),
      payload: buildVietQrPayload(input),
      imageUrl: buildVietQrImageUrl(input),
    });
  }
  return results;
}
