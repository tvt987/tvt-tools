export interface RegexMatchItem {
  index: number;
  end: number;
  fullMatch: string;
  groups: (string | undefined)[];
  namedGroups: Record<string, string | undefined>;
}

export interface RegexExecutionResult {
  valid: boolean;
  error: string | null;
  matches: RegexMatchItem[];
  replacedText: string;
  truncated: boolean;
}

export type RedosRiskLevel = 'SAFE' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface RedosFinding {
  severity: RedosRiskLevel;
  rule: string;
  snippet: string;
  explanation: string;
  mitigation: string;
}

export interface RedosAnalysis {
  level: RedosRiskLevel;
  score: number; // 0 (safe) -> 100 (critical)
  findings: RedosFinding[];
}

export interface RegexPreset {
  id: string;
  name: string;
  category: 'VN' | 'DEV';
  pattern: string;
  flags: string;
  sample: string;
  description: string;
}

export const REGEX_PRESETS: readonly RegexPreset[] = [
  {
    id: 'vn-phone',
    name: 'VN Mobile Phone',
    category: 'VN',
    pattern: '(?:\\+84|0)(3[2-9]|5[25689]|7[06-9]|8[1-9]|9\\d)(\\d{7})\\b',
    flags: 'g',
    sample: 'Hotline: 0931467024, CSKH: +84389123456, Invalid: 0123456789',
    description: 'Matches Vietnam 10-digit mobile numbers (+84 / 03x / 05x / 07x / 08x / 09x).',
  },
  {
    id: 'vn-cccd',
    name: 'Vietnam CCCD (12 Digits)',
    category: 'VN',
    pattern: '\\b(0[0-9]{2})([0-9])([0-9]{2})([0-9]{6})\\b',
    flags: 'g',
    sample: 'CCCD: 079204012345 (HCM, Male 2004) | Backup: 001099004512',
    description: 'Extracts Province(1), Century+Gender(2), BirthYear(3), and Random ID(4).',
  },
  {
    id: 'vn-tax',
    name: 'Vietnam Tax Code (MST)',
    category: 'VN',
    pattern: '\\b(\\d{10})(?:-(\\d{3}))?\\b',
    flags: 'g',
    sample: 'HQ MST: 0318924610 | Branch MST: 0316549821-002',
    description: 'Matches 10-digit enterprise Tax ID with optional 3-digit branch suffix.',
  },
  {
    id: 'vietqr-order',
    name: 'VietQR Order Code',
    category: 'VN',
    pattern: '\\b(TVTORD)([0-9]{4,8})\\b',
    flags: 'gi',
    sample: 'CHUYEN KHOAN TVTORD9821 VA TVTORD104520 QUA NAPAS 247',
    description: 'Auto-reconciliation order token inside bank transfer memos.',
  },
  {
    id: 'vn-plate',
    name: 'VN License Plate',
    category: 'VN',
    pattern: '\\b([1-9][0-9])([A-Z][0-9]?)-(\\d{3}\\.\\d{2}|\\d{4,5})\\b',
    flags: 'g',
    sample: 'Fleet: 51H-882.91, 30K-412.05, 59P2-98412',
    description: 'Captures province code, series, and registration number.',
  },
  {
    id: 'email',
    name: 'Email Address',
    category: 'DEV',
    pattern: '([a-zA-Z0-9._%+-]+)@([a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})',
    flags: 'g',
    sample: 'Contact tinhkun102@gmail.com or finance@saigonretail.vn',
    description: 'Splits email local-part and domain into capture groups.',
  },
  {
    id: 'semver',
    name: 'Semantic Version 2.0',
    category: 'DEV',
    pattern: '\\bv?(\\d+)\\.(\\d+)\\.(\\d+)(?:-([0-9A-Za-z.-]+))?\\b',
    flags: 'g',
    sample: 'Releases: v2.14.0, 1.0.0-rc.2, 8.0.11-preview.1',
    description: 'Captures major, minor, patch, and optional pre-release tag.',
  },
  {
    id: 'ipv4',
    name: 'IPv4 Address',
    category: 'DEV',
    pattern: '\\b((?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\.){3}(?:25[0-5]|2[0-4]\\d|1?\\d?\\d)\\b',
    flags: 'g',
    sample: 'Upstream: 10.0.14.22, Gateway: 192.168.1.1, Invalid: 999.1.2.3',
    description: 'Strict 0–255 octet IPv4 validation.',
  },
  {
    id: 'jwt',
    name: 'JWT Compact Token',
    category: 'DEV',
    pattern: '\\b(eyJ[A-Za-z0-9_-]+)\\.(eyJ[A-Za-z0-9_-]+)\\.([A-Za-z0-9_-]+)\\b',
    flags: 'g',
    sample: 'Authorization: Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ0dnQifQ.sig_987xyz',
    description: 'Matches header, payload, and signature segments of a JWT.',
  },
  {
    id: 'iso-date',
    name: 'ISO-8601 Timestamp',
    category: 'DEV',
    pattern: '(\\d{4})-(\\d{2})-(\\d{2})T(\\d{2}:\\d{2}:\\d{2})(Z|[+-]\\d{2}:\\d{2})',
    flags: 'g',
    sample: 'Audit log: 2026-11-26T10:30:00+07:00 synced at 2026-11-26T03:30:00Z',
    description: 'Parses year, month, day, time, and timezone offset.',
  },
  {
    id: 'url-query',
    name: 'HTTPS URL + Host',
    category: 'DEV',
    pattern: '(https?)://([a-zA-Z0-9.-]+)(/[^\\s?#]*)?(?:\\?([^\\s#]*))?',
    flags: 'g',
    sample: 'Live: https://tvt987.github.io/tvt-tools/?mode=pro&lang=en',
    description: 'Extracts protocol, hostname, path, and query string.',
  },
  {
    id: 'uuid',
    name: 'UUID v4 / v7',
    category: 'DEV',
    pattern: '\\b[0-9a-f]{8}-[0-9a-f]{4}-([1-7])[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\\b',
    flags: 'gi',
    sample: 'Trace IDs: 01936a4e-7c21-7d3a-9f11-88c1e2a94412 & 550e8400-e29b-41d4-a716-446655440000',
    description: 'Captures UUID version digit (group 1) in RFC 4122/9562 IDs.',
  },
] as const;

export function executeRegex(
  pattern: string,
  flags: string,
  text: string,
  replacement?: string,
  maxMatches = 500,
): RegexExecutionResult {
  if (!pattern) {
    return { valid: true, error: null, matches: [], replacedText: text, truncated: false };
  }

  const allowedFlags = Array.from(new Set(flags.split('').filter((f) => 'gimsu'.includes(f)))).join('');
  let regex: RegExp;
  try {
    regex = new RegExp(pattern, allowedFlags);
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : 'Invalid regular expression',
      matches: [],
      replacedText: text,
      truncated: false,
    };
  }

  const matches: RegexMatchItem[] = [];
  let truncated = false;

  if (allowedFlags.includes('g')) {
    let m: RegExpExecArray | null;
    while ((m = regex.exec(text)) !== null) {
      if (matches.length >= maxMatches) {
        truncated = true;
        break;
      }
      matches.push({
        index: m.index,
        end: m.index + m[0].length,
        fullMatch: m[0],
        groups: m.slice(1),
        namedGroups: m.groups ? { ...m.groups } : {},
      });
      if (m[0].length === 0) {
        regex.lastIndex++;
      }
    }
  } else {
    const m = regex.exec(text);
    if (m) {
      matches.push({
        index: m.index,
        end: m.index + m[0].length,
        fullMatch: m[0],
        groups: m.slice(1),
        namedGroups: m.groups ? { ...m.groups } : {},
      });
    }
  }

  let replacedText = text;
  if (replacement !== undefined) {
    try {
      const replaceRe = new RegExp(pattern, allowedFlags);
      replacedText = text.replace(replaceRe, replacement);
    } catch {
      replacedText = text;
    }
  }

  return { valid: true, error: null, matches, replacedText, truncated };
}

/**
 * Static ReDoS (Regular Expression Denial of Service) catastrophic backtracking analyzer.
 */
export function analyzeRedosRisk(pattern: string): RedosAnalysis {
  const findings: RedosFinding[] = [];
  if (!pattern.trim()) {
    return { level: 'SAFE', score: 0, findings: [] };
  }

  // 1. Nested quantifiers: e.g. (a+)+, (\w*)*, ([a-z]+){2,}, (a+b?)+
  const nestedQuantifierRe = /\((?:[^()\\]|\\.)*[+*](?:[^()\\]|\\.)*\)(?:[+*]|\{\d+,\d*\})/g;
  for (const m of pattern.matchAll(nestedQuantifierRe)) {
    findings.push({
      severity: 'CRITICAL',
      rule: 'REDOS-001: Nested Quantifier (Star-Height > 1)',
      snippet: m[0],
      explanation: 'A quantified group contains an inner unbounded quantifier, creating exponential O(2^n) backtracking on non-matching inputs.',
      mitigation: 'Flatten the nested quantifier or replace with a single bounded character class such as [a-z]{1,64}.',
    });
  }

  // 2. Overlapping alternation inside repetition: e.g. (a|aa)+, (\w|\d)+, (ab|a)*
  const altRepeatRe = /\(([^()\\|]+)\|([^()\\]+)\)(?:[+*]|\{\d+,\d*\})/g;
  for (const m of pattern.matchAll(altRepeatRe)) {
    const left = m[1];
    const right = m[2];
    const overlaps =
      left === right ||
      left.startsWith(right) ||
      right.startsWith(left) ||
      (left.includes('\\w') && right.includes('\\d')) ||
      (right.includes('\\w') && left.includes('\\d'));
    if (overlaps) {
      findings.push({
        severity: 'HIGH',
        rule: 'REDOS-002: Overlapping Alternation Under Quantifier',
        snippet: m[0],
        explanation: 'Multiple alternation branches can match the same prefix inside a repeated group, causing exponential path branching.',
        mitigation: 'Make branches mutually disjoint (e.g. factor common prefix outside the alternation).',
      });
    }
  }

  // 3. Adjacent unbounded wildcards: .*.* or .+.+ or \s*\s*
  const adjacentWildRe = /(?:\.\*|\.\+|\\s\*|\\s\+|\\w\*|\\w\+)[^()|]{0,4}(?:\.\*|\.\+|\\s\*|\\s\+|\\w\*|\\w\+)/g;
  for (const m of pattern.matchAll(adjacentWildRe)) {
    findings.push({
      severity: 'MEDIUM',
      rule: 'REDOS-003: Adjacent Unbounded Greedy Quantifiers',
      snippet: m[0],
      explanation: 'Two adjacent greedy wildcards compete for the same characters, triggering quadratic O(n^2) backtracking.',
      mitigation: 'Use negated character classes (e.g. [^,]+) or lazy quantifiers with clear delimiters.',
    });
  }

  // 4. Backreferences under quantifiers
  if (/\\[1-9][+*]/.test(pattern)) {
    findings.push({
      severity: 'MEDIUM',
      rule: 'REDOS-004: Quantified Backreference',
      snippet: pattern.match(/\\[1-9][+*]/)?.[0] ?? '\\1+',
      explanation: 'Backreferences require non-regular NFA matching and can trigger super-linear blowups.',
      mitigation: 'Limit match length or validate repeated segments programmatically.',
    });
  }

  const weights: Record<RedosRiskLevel, number> = {
    SAFE: 0,
    LOW: 15,
    MEDIUM: 40,
    HIGH: 72,
    CRITICAL: 95,
  };

  let score = 0;
  let level: RedosRiskLevel = 'SAFE';
  for (const f of findings) {
    score = Math.min(100, Math.max(score, weights[f.severity]) + (findings.length > 1 ? 5 : 0));
  }
  if (findings.some((f) => f.severity === 'CRITICAL')) level = 'CRITICAL';
  else if (findings.some((f) => f.severity === 'HIGH')) level = 'HIGH';
  else if (findings.some((f) => f.severity === 'MEDIUM')) level = 'MEDIUM';
  else if (findings.some((f) => f.severity === 'LOW')) level = 'LOW';

  return { level, score, findings };
}
