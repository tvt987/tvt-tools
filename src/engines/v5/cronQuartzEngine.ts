export type CronDialect = 'unix-5' | 'quartz-6';

export interface ParsedCronField {
  raw: string;
  values: number[];
  isWildcard: boolean;
  hasLast?: boolean;
  nthWeekday?: { dow: number; nth: number };
}

export interface ParsedCronResult {
  valid: boolean;
  error?: string;
  dialect: CronDialect;
  normalized: string;
  second?: ParsedCronField;
  minute: ParsedCronField;
  hour: ParsedCronField;
  dayOfMonth: ParsedCronField;
  month: ParsedCronField;
  dayOfWeek: ParsedCronField;
  humanEn: string;
  humanVi: string;
}

export interface CronTzZone {
  id: string;
  label: string;
  iana: string;
  shortCode: string;
}

export interface CronExecutionRow {
  index: number;
  isoUtc: string;
  epochMs: number;
  perZone: {
    zoneId: string;
    shortCode: string;
    formatted: string;
    hour24: number;
    band: 'BUSINESS' | 'EVENING' | 'QUIET';
  }[];
}

export interface CronPreset {
  id: string;
  labelVi: string;
  labelEn: string;
  expression: string;
  jobName: string;
  image: string;
}

export const CRON_ZONES: readonly CronTzZone[] = [
  { id: 'utc', label: 'UTC', iana: 'UTC', shortCode: 'UTC' },
  { id: 'vn', label: 'Ho Chi Minh (VN)', iana: 'Asia/Ho_Chi_Minh', shortCode: 'VN+7' },
  { id: 'us-est', label: 'New York (EST/EDT)', iana: 'America/New_York', shortCode: 'US-E' },
  { id: 'us-pst', label: 'San Francisco (PST/PDT)', iana: 'America/Los_Angeles', shortCode: 'US-W' },
  { id: 'eu-cet', label: 'Berlin (CET/CEST)', iana: 'Europe/Berlin', shortCode: 'EU' },
  { id: 'tyo', label: 'Tokyo (JST)', iana: 'Asia/Tokyo', shortCode: 'TYO' },
];

export const CRON_PRESETS: readonly CronPreset[] = [
  {
    id: 'nightly-db-backup',
    labelVi: 'Backup DB 02:30 mỗi ngày',
    labelEn: 'Nightly DB Snapshot (02:30 UTC)',
    expression: '30 2 * * *',
    jobName: 'pg-nightly-snapshot',
    image: 'postgres:17-alpine',
  },
  {
    id: 'weekday-billing',
    labelVi: 'Chốt hóa đơn 15 phút giờ hành chính',
    labelEn: 'Weekday Billing Sync (*/15 9-17 Mon-Fri)',
    expression: '*/15 9-17 * * 1-5',
    jobName: 'stripe-invoice-reconcile',
    image: 'ghcr.io/tvt987/billing-worker:v5.0',
  },
  {
    id: 'quartz-sec-health',
    labelVi: 'Quartz 6-field: mỗi 30 giây đầu giờ',
    labelEn: 'Quartz 6-Field: Every 30s at :00/:30',
    expression: '0/30 0,30 * * * ?',
    jobName: 'slo-synthetic-probe',
    image: 'ghcr.io/tvt987/probe:v5.0',
  },
  {
    id: 'month-end-close',
    labelVi: 'Cuối tháng (Ngày L) lúc 23:45',
    labelEn: 'Month-End Ledger Close (L @ 23:45)',
    expression: '45 23 L * *',
    jobName: 'finance-month-close',
    image: 'ghcr.io/tvt987/ledger-close:v5.0',
  },
  {
    id: 'third-friday-release',
    labelVi: 'Thứ Sáu tuần 3 hàng tháng (5#3)',
    labelEn: '3rd Friday Monthly Patch (5#3)',
    expression: '0 14 * * 5#3',
    jobName: 'k8s-node-patch-window',
    image: 'bitnami/kubectl:1.32',
  },
];

const MACROS: Record<string, string> = {
  '@yearly': '0 0 1 1 *',
  '@annually': '0 0 1 1 *',
  '@monthly': '0 0 1 * *',
  '@weekly': '0 0 * * 0',
  '@daily': '0 0 * * *',
  '@midnight': '0 0 * * *',
  '@hourly': '0 * * * *',
};

const MONTH_NAMES: Record<string, number> = {
  JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6,
  JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12,
};

const DOW_NAMES: Record<string, number> = {
  SUN: 0, MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6,
};

function normalizeTokenName(token: string, map?: Record<string, number>): string {
  if (!map) return token;
  let out = token.toUpperCase();
  for (const [k, v] of Object.entries(map)) {
    out = out.replace(new RegExp(`\\b${k}\\b`, 'g'), String(v));
  }
  return out;
}

function parseField(
  raw: string,
  min: number,
  max: number,
  nameMap?: Record<string, number>,
  isDow = false,
  allowLast = false,
): { field?: ParsedCronField; error?: string } {
  const token = normalizeTokenName(raw.trim(), nameMap);
  if (!token) return { error: 'Empty cron field' };

  if (token === '*' || token === '?') {
    const all: number[] = [];
    for (let i = min; i <= max; i++) all.push(i);
    return { field: { raw, values: all, isWildcard: true } };
  }

  if (allowLast && token === 'L') {
    return { field: { raw, values: [], isWildcard: false, hasLast: true } };
  }

  if (isDow && /^\d+#[1-5]$/.test(token)) {
    const [dRaw, nthRaw] = token.split('#');
    const dow = Number(dRaw) === 7 ? 0 : Number(dRaw);
    const nth = Number(nthRaw);
    if (dow < 0 || dow > 6 || nth < 1 || nth > 5) {
      return { error: `Invalid nth weekday "${raw}"` };
    }
    return { field: { raw, values: [dow], isWildcard: false, nthWeekday: { dow, nth } } };
  }

  const set = new Set<number>();
  const parts = token.split(',');
  for (const part of parts) {
    if (!part) return { error: `Invalid comma token in "${raw}"` };
    const [rangePart, stepPart] = part.split('/');
    if (part.split('/').length > 2) return { error: `Too many slashes in "${raw}"` };

    let step = 1;
    if (stepPart !== undefined) {
      if (!/^\d+$/.test(stepPart)) return { error: `Invalid step "${stepPart}" in "${raw}"` };
      step = Number(stepPart);
      if (step <= 0) return { error: `Step must be > 0 in "${raw}"` };
    }

    let start: number;
    let end: number;

    if (rangePart === '*' || rangePart === '?') {
      start = min;
      end = max;
    } else if (rangePart.includes('-')) {
      const [sStr, eStr] = rangePart.split('-');
      if (!/^\d+$/.test(sStr) || !/^\d+$/.test(eStr)) {
        return { error: `Invalid range "${rangePart}" in "${raw}"` };
      }
      start = Number(sStr);
      end = Number(eStr);
    } else {
      if (!/^\d+$/.test(rangePart)) return { error: `Invalid value "${rangePart}" in "${raw}"` };
      start = Number(rangePart);
      end = stepPart !== undefined ? max : start;
    }

    if (isDow && start === 7) start = 0;
    if (isDow && end === 7) end = 6;

    if (start < min || start > max || end < min || end > max || start > end) {
      return { error: `Value out of bounds [${min}..${max}] in "${raw}"` };
    }

    for (let v = start; v <= end; v += step) {
      set.add(v);
    }
  }

  const values = [...set].sort((a, b) => a - b);
  return { field: { raw, values, isWildcard: false } };
}

function emptyField(): ParsedCronField {
  return { raw: '', values: [], isWildcard: false };
}

const DOW_LABELS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DOW_LABELS_VI = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

function describeSchedule(
  dialect: CronDialect,
  sec: ParsedCronField | undefined,
  min: ParsedCronField,
  hour: ParsedCronField,
  dom: ParsedCronField,
  month: ParsedCronField,
  dow: ParsedCronField,
): { en: string; vi: string } {
  const secEn = dialect === 'quartz-6' && sec && !sec.isWildcard ? `at second ${sec.raw}, ` : '';
  const secVi = dialect === 'quartz-6' && sec && !sec.isWildcard ? `tại giây ${sec.raw}, ` : '';

  let timeEn: string;
  let timeVi: string;
  if (min.raw.startsWith('*/')) {
    const step = min.raw.slice(2);
    timeEn = `Every ${step} minutes`;
    timeVi = `Mỗi ${step} phút`;
  } else if (min.isWildcard && hour.isWildcard) {
    timeEn = 'Every minute';
    timeVi = 'Mỗi phút';
  } else if (!min.isWildcard && !hour.isWildcard && min.values.length === 1 && hour.values.length === 1) {
    const hh = String(hour.values[0]).padStart(2, '0');
    const mm = String(min.values[0]).padStart(2, '0');
    timeEn = `At ${hh}:${mm} UTC`;
    timeVi = `Lúc ${hh}:${mm} UTC`;
  } else {
    timeEn = `At minute ${min.isWildcard ? '*' : min.raw} past hour ${hour.isWildcard ? '*' : hour.raw} UTC`;
    timeVi = `Tại phút ${min.isWildcard ? '*' : min.raw}, giờ ${hour.isWildcard ? '*' : hour.raw} UTC`;
  }

  let dayEn = '';
  let dayVi = '';
  if (dom.hasLast) {
    dayEn = ' on the last day of the month';
    dayVi = ' vào ngày cuối cùng của tháng';
  } else if (dow.nthWeekday) {
    dayEn = ` on the #${dow.nthWeekday.nth} ${DOW_LABELS_EN[dow.nthWeekday.dow]} of the month`;
    dayVi = ` vào ${DOW_LABELS_VI[dow.nthWeekday.dow]} tuần thứ ${dow.nthWeekday.nth} hàng tháng`;
  } else if (!dom.isWildcard) {
    dayEn = ` on day ${dom.raw} of month`;
    dayVi = ` vào ngày ${dom.raw} hàng tháng`;
  } else if (!dow.isWildcard) {
    const enDays = dow.values.map((d) => DOW_LABELS_EN[d]).join(', ');
    const viDays = dow.values.map((d) => DOW_LABELS_VI[d]).join(', ');
    dayEn = ` on ${enDays}`;
    dayVi = ` vào các ngày ${viDays}`;
  } else {
    dayEn = ' every day';
    dayVi = ' mỗi ngày';
  }

  const monEn = month.isWildcard ? '' : ` in month ${month.raw}`;
  const monVi = month.isWildcard ? '' : ` trong tháng ${month.raw}`;

  return {
    en: `${secEn}${timeEn}${dayEn}${monEn}`.replace(/^./, (c) => c.toUpperCase()),
    vi: `${secVi}${timeVi}${dayVi}${monVi}`.replace(/^./, (c) => c.toUpperCase()),
  };
}

export function parseCronExpression(input: string): ParsedCronResult {
  const trimmed = input.trim();
  const expanded = MACROS[trimmed.toLowerCase()] ?? trimmed;
  const parts = expanded.split(/\s+/).filter(Boolean);

  if (parts.length !== 5 && parts.length !== 6) {
    return {
      valid: false,
      error: `Expected 5 fields (UNIX/K8s) or 6 fields (Quartz), got ${parts.length}`,
      dialect: 'unix-5',
      normalized: trimmed,
      minute: emptyField(),
      hour: emptyField(),
      dayOfMonth: emptyField(),
      month: emptyField(),
      dayOfWeek: emptyField(),
      humanEn: '',
      humanVi: '',
    };
  }

  const dialect: CronDialect = parts.length === 6 ? 'quartz-6' : 'unix-5';
  let idx = 0;
  let secField: ParsedCronField | undefined;
  if (dialect === 'quartz-6') {
    const s = parseField(parts[idx++], 0, 59);
    if (s.error || !s.field) return failCron(trimmed, dialect, `Second: ${s.error}`);
    secField = s.field;
  }

  const m = parseField(parts[idx++], 0, 59);
  if (m.error || !m.field) return failCron(trimmed, dialect, `Minute: ${m.error}`);

  const h = parseField(parts[idx++], 0, 23);
  if (h.error || !h.field) return failCron(trimmed, dialect, `Hour: ${h.error}`);

  const dom = parseField(parts[idx++], 1, 31, undefined, false, true);
  if (dom.error || !dom.field) return failCron(trimmed, dialect, `Day-of-month: ${dom.error}`);

  const mon = parseField(parts[idx++], 1, 12, MONTH_NAMES);
  if (mon.error || !mon.field) return failCron(trimmed, dialect, `Month: ${mon.error}`);

  const dow = parseField(parts[idx++], 0, 6, DOW_NAMES, true, false);
  if (dow.error || !dow.field) return failCron(trimmed, dialect, `Day-of-week: ${dow.error}`);

  const human = describeSchedule(dialect, secField, m.field, h.field, dom.field, mon.field, dow.field);

  return {
    valid: true,
    dialect,
    normalized: parts.join(' '),
    second: secField,
    minute: m.field,
    hour: h.field,
    dayOfMonth: dom.field,
    month: mon.field,
    dayOfWeek: dow.field,
    humanEn: human.en,
    humanVi: human.vi,
  };
}

function failCron(raw: string, dialect: CronDialect, error: string): ParsedCronResult {
  return {
    valid: false,
    error,
    dialect,
    normalized: raw,
    minute: emptyField(),
    hour: emptyField(),
    dayOfMonth: emptyField(),
    month: emptyField(),
    dayOfWeek: emptyField(),
    humanEn: '',
    humanVi: '',
  };
}

function daysInUtcMonth(year: number, month1Based: number): number {
  return new Date(Date.UTC(year, month1Based, 0)).getUTCDate();
}

function matchesDay(date: Date, dom: ParsedCronField, dow: ParsedCronField): boolean {
  const day = date.getUTCDate();
  const weekDay = date.getUTCDay();
  const lastDay = daysInUtcMonth(date.getUTCFullYear(), date.getUTCMonth() + 1);

  const domMatch = dom.hasLast ? day === lastDay : dom.values.includes(day);
  let dowMatch: boolean;
  if (dow.nthWeekday) {
    const nth = Math.floor((day - 1) / 7) + 1;
    dowMatch = weekDay === dow.nthWeekday.dow && nth === dow.nthWeekday.nth;
  } else {
    dowMatch = dow.values.includes(weekDay);
  }

  // Standard cron semantics: if both DOM and DOW are restricted, either matches; otherwise AND
  if (!dom.isWildcard && !dow.isWildcard) {
    return domMatch || dowMatch;
  }
  return domMatch && dowMatch;
}

function formatInIana(epochMs: number, iana: string): { formatted: string; hour24: number } {
  const dt = new Date(epochMs);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: iana,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).formatToParts(dt);

  const map: Record<string, string> = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  const hour24 = Number(map.hour ?? '0') % 24;
  return {
    formatted: `${map.month}-${map.day} ${String(hour24).padStart(2, '0')}:${map.minute}:${map.second}`,
    hour24,
  };
}

function classifyHourBand(h: number): 'BUSINESS' | 'EVENING' | 'QUIET' {
  if (h >= 9 && h < 18) return 'BUSINESS';
  if (h >= 18 && h < 23) return 'EVENING';
  return 'QUIET';
}

export function computeNextExecutions(
  expression: string,
  count = 20,
  fromDate: Date = new Date('2026-12-04T00:00:00Z'),
  zones: readonly CronTzZone[] = CRON_ZONES,
): { parsed: ParsedCronResult; rows: CronExecutionRow[] } {
  const parsed = parseCronExpression(expression);
  if (!parsed.valid) return { parsed, rows: [] };

  const target = Math.max(1, Math.min(50, count));
  const rows: CronExecutionRow[] = [];
  const secondsList = parsed.dialect === 'quartz-6' && parsed.second ? parsed.second.values : [0];

  const cursor = new Date(fromDate.getTime());
  cursor.setUTCMilliseconds(0);
  if (parsed.dialect === 'unix-5') {
    cursor.setUTCSeconds(0);
    cursor.setUTCMinutes(cursor.getUTCMinutes() + 1);
  } else {
    cursor.setUTCSeconds(cursor.getUTCSeconds() + 1);
  }

  const maxIterations = 250_000;
  let guard = 0;

  while (rows.length < target && guard < maxIterations) {
    guard++;
    const mon = cursor.getUTCMonth() + 1;
    if (!parsed.month.values.includes(mon)) {
      cursor.setUTCMonth(cursor.getUTCMonth() + 1, 1);
      cursor.setUTCHours(0, 0, 0, 0);
      continue;
    }

    if (!matchesDay(cursor, parsed.dayOfMonth, parsed.dayOfWeek)) {
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      cursor.setUTCHours(0, 0, 0, 0);
      continue;
    }

    const hr = cursor.getUTCHours();
    if (!parsed.hour.values.includes(hr)) {
      const nextHr = parsed.hour.values.find((v) => v > hr);
      if (nextHr !== undefined) {
        cursor.setUTCHours(nextHr, 0, 0, 0);
      } else {
        cursor.setUTCDate(cursor.getUTCDate() + 1);
        cursor.setUTCHours(0, 0, 0, 0);
      }
      continue;
    }

    const min = cursor.getUTCMinutes();
    if (!parsed.minute.values.includes(min)) {
      const nextMin = parsed.minute.values.find((v) => v > min);
      if (nextMin !== undefined) {
        cursor.setUTCMinutes(nextMin, 0, 0);
      } else {
        cursor.setUTCHours(hr + 1, 0, 0, 0);
      }
      continue;
    }

    const sec = cursor.getUTCSeconds();
    const matchedSec = secondsList.find((v) => v >= sec);
    if (matchedSec === undefined) {
      cursor.setUTCMinutes(min + 1, 0, 0);
      continue;
    }

    cursor.setUTCSeconds(matchedSec, 0);
    const epochMs = cursor.getTime();
    rows.push({
      index: rows.length + 1,
      isoUtc: cursor.toISOString().replace('.000Z', 'Z'),
      epochMs,
      perZone: zones.map((z) => {
        const info = formatInIana(epochMs, z.iana);
        return {
          zoneId: z.id,
          shortCode: z.shortCode,
          formatted: info.formatted,
          hour24: info.hour24,
          band: classifyHourBand(info.hour24),
        };
      }),
    });

    if (parsed.dialect === 'quartz-6') {
      cursor.setUTCSeconds(matchedSec + 1, 0);
    } else {
      cursor.setUTCMinutes(min + 1, 0, 0);
    }
  }

  return { parsed, rows };
}

export function generateK8sCronJobYaml(
  expression: string,
  jobName = 'tvt-scheduled-worker',
  image = 'ghcr.io/tvt987/worker:v5.0',
  timeZone = 'UTC',
): string {
  const safeName = jobName.toLowerCase().replace(/[^a-z0-9-]/g, '-').slice(0, 52) || 'cron-worker';
  const schedule = expression.trim().split(/\s+/).length === 6
    ? expression.trim().split(/\s+/).slice(1).join(' ')
    : expression.trim();

  return [
    'apiVersion: batch/v1',
    'kind: CronJob',
    'metadata:',
    `  name: ${safeName}`,
    'spec:',
    `  schedule: "${schedule}"`,
    `  timeZone: "${timeZone}"`,
    '  concurrencyPolicy: Forbid',
    '  successfulJobsHistoryLimit: 3',
    '  failedJobsHistoryLimit: 3',
    '  jobTemplate:',
    '    spec:',
    '      backoffLimit: 2',
    '      template:',
    '        spec:',
    '          restartPolicy: OnFailure',
    '          containers:',
    `            - name: ${safeName}`,
    `              image: ${image}`,
    '              resources:',
    '                requests: { cpu: "100m", memory: "128Mi" }',
    '                limits: { cpu: "500m", memory: "512Mi" }',
  ].join('\n');
}
