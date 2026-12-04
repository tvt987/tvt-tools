export interface SemVer {
  raw: string;
  major: number;
  minor: number;
  patch: number;
  prerelease: (string | number)[];
  build: string[];
}

export interface RangeMatchItem {
  version: string;
  parsed: SemVer | null;
  satisfies: boolean;
}

export interface RangeResolutionResult {
  validRange: boolean;
  error?: string;
  range: string;
  results: RangeMatchItem[];
  highestMatch: string | null;
  lowestMatch: string | null;
  matchedCount: number;
}

export interface ParsedCommit {
  lineNumber: number;
  raw: string;
  valid: boolean;
  type: string;
  scope: string | null;
  breaking: boolean;
  subject: string;
  issueRef: string | null;
  error?: string;
}

export interface ChangelogReport {
  currentVersion: string;
  recommendedBump: 'major' | 'minor' | 'patch' | 'none';
  nextVersion: string;
  commits: ParsedCommit[];
  validCount: number;
  invalidCount: number;
  breakingCount: number;
  sections: {
    breaking: ParsedCommit[];
    feat: ParsedCommit[];
    fix: ParsedCommit[];
    perf: ParsedCommit[];
    refactor: ParsedCommit[];
    other: ParsedCommit[];
  };
  markdown: string;
}

export const ALLOWED_COMMIT_TYPES = [
  'feat',
  'fix',
  'perf',
  'refactor',
  'docs',
  'test',
  'build',
  'ci',
  'chore',
  'revert',
  'style',
] as const;

export const SEMVER_PRESET_VERSIONS = [
  '0.9.0',
  '1.0.0-alpha.1',
  '1.0.0-beta.2',
  '1.0.0',
  '1.2.0',
  '1.2.4',
  '1.3.0',
  '1.9.1',
  '2.0.0-rc.1',
  '2.0.0',
  '2.1.5',
  '3.0.0',
].join('\n');

export const SAMPLE_CONVENTIONAL_COMMITS = [
  'feat(auth)!: migrate session tokens from HS256 to EdDSA Ed25519 (#412)',
  'feat(api): add cursor-based pagination for /v2/orders endpoint (#418)',
  'fix(billing): prevent double-charging webhook retries on 504 timeout (#421)',
  'perf(sql): switch hot-path voucher lookup to covering index + Dapper (#425)',
  'refactor(cache): consolidate Redis cluster lock backoff helper (#429)',
  'docs(readme): add zero-trust deployment topology diagram',
  'updated stuff in config',
  'ci(actions): pin Node 22 LTS and enable vitest coverage gate',
].join('\n');

const SEMVER_RE =
  /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

export function parseSemver(input: string): SemVer | null {
  const clean = input.trim();
  const m = SEMVER_RE.exec(clean);
  if (!m) return null;
  const prerelease = m[4]
    ? m[4].split('.').map((p) => (/^\d+$/.test(p) ? Number(p) : p))
    : [];
  const build = m[5] ? m[5].split('.') : [];
  return {
    raw: clean.replace(/^v/, ''),
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    prerelease,
    build,
  };
}

export function compareSemver(a: SemVer, b: SemVer): -1 | 0 | 1 {
  if (a.major !== b.major) return a.major > b.major ? 1 : -1;
  if (a.minor !== b.minor) return a.minor > b.minor ? 1 : -1;
  if (a.patch !== b.patch) return a.patch > b.patch ? 1 : -1;

  const aPre = a.prerelease;
  const bPre = b.prerelease;
  if (aPre.length === 0 && bPre.length === 0) return 0;
  if (aPre.length === 0) return 1;
  if (bPre.length === 0) return -1;

  const len = Math.max(aPre.length, bPre.length);
  for (let i = 0; i < len; i++) {
    if (i >= aPre.length) return -1;
    if (i >= bPre.length) return 1;
    const x = aPre[i];
    const y = bPre[i];
    if (x === y) continue;
    const xNum = typeof x === 'number';
    const yNum = typeof y === 'number';
    if (xNum && yNum) return x > y ? 1 : -1;
    if (xNum && !yNum) return -1;
    if (!xNum && yNum) return 1;
    return String(x) > String(y) ? 1 : -1;
  }
  return 0;
}

interface Comparator {
  op: '>=' | '<=' | '>' | '<' | '=';
  target: SemVer;
}

function makeSimpleSemver(major: number, minor: number, patch: number): SemVer {
  return { raw: `${major}.${minor}.${patch}`, major, minor, patch, prerelease: [], build: [] };
}

function parseComparatorToken(token: string): Comparator[] | null {
  const t = token.trim();
  if (!t || t === '*' || t === 'x' || t === 'X') {
    return [{ op: '>=', target: makeSimpleSemver(0, 0, 0) }];
  }

  // Caret range ^x.y.z
  if (t.startsWith('^')) {
    const body = t.slice(1);
    const partial = /^(\d+)(?:\.(\d+|x|\*))?(?:\.(\d+|x|\*))?(?:-([0-9a-zA-Z.-]+))?$/.exec(body);
    if (!partial) return null;
    const maj = Number(partial[1]);
    const min = partial[2] && partial[2] !== 'x' && partial[2] !== '*' ? Number(partial[2]) : 0;
    const pat = partial[3] && partial[3] !== 'x' && partial[3] !== '*' ? Number(partial[3]) : 0;
    const lower = parseSemver(`${maj}.${min}.${pat}${partial[4] ? `-${partial[4]}` : ''}`);
    if (!lower) return null;
    let upper: SemVer;
    if (maj > 0) upper = makeSimpleSemver(maj + 1, 0, 0);
    else if (min > 0) upper = makeSimpleSemver(0, min + 1, 0);
    else upper = makeSimpleSemver(0, 0, pat + 1);
    return [
      { op: '>=', target: lower },
      { op: '<', target: upper },
    ];
  }

  // Tilde range ~x.y.z
  if (t.startsWith('~')) {
    const body = t.slice(1);
    const partial = /^(\d+)(?:\.(\d+))?(?:\.(\d+))?(?:-([0-9a-zA-Z.-]+))?$/.exec(body);
    if (!partial) return null;
    const maj = Number(partial[1]);
    const hasMin = partial[2] !== undefined;
    const min = hasMin ? Number(partial[2]) : 0;
    const pat = partial[3] !== undefined ? Number(partial[3]) : 0;
    const lower = parseSemver(`${maj}.${min}.${pat}${partial[4] ? `-${partial[4]}` : ''}`);
    if (!lower) return null;
    const upper = hasMin ? makeSimpleSemver(maj, min + 1, 0) : makeSimpleSemver(maj + 1, 0, 0);
    return [
      { op: '>=', target: lower },
      { op: '<', target: upper },
    ];
  }

  // Wildcard 1.x or 1.2.x
  const xMatch = /^(\d+)\.(x|\*|[0-9]+)(?:\.(x|\*))?$/.exec(t);
  if (xMatch && (xMatch[2] === 'x' || xMatch[2] === '*' || xMatch[3] === 'x' || xMatch[3] === '*')) {
    const maj = Number(xMatch[1]);
    if (xMatch[2] === 'x' || xMatch[2] === '*') {
      return [
        { op: '>=', target: makeSimpleSemver(maj, 0, 0) },
        { op: '<', target: makeSimpleSemver(maj + 1, 0, 0) },
      ];
    }
    const min = Number(xMatch[2]);
    return [
      { op: '>=', target: makeSimpleSemver(maj, min, 0) },
      { op: '<', target: makeSimpleSemver(maj, min + 1, 0) },
    ];
  }

  // Explicit operator >= <= > < =
  const opMatch = /^(>=|<=|>|<|=)?\s*(.+)$/.exec(t);
  if (!opMatch) return null;
  const op = (opMatch[1] ?? '=') as Comparator['op'];
  const parsed = parseSemver(opMatch[2]);
  if (!parsed) return null;
  return [{ op, target: parsed }];
}

function parseRangeOrGroups(rangeStr: string): Comparator[][] | null {
  const orSegments = rangeStr.split('||').map((s) => s.trim()).filter(Boolean);
  if (orSegments.length === 0) return null;

  const groups: Comparator[][] = [];
  for (const seg of orSegments) {
    // Handle hyphen range "a - b"
    const hyphen = /^([^\s]+)\s+-\s+([^\s]+)$/.exec(seg);
    if (hyphen) {
      const low = parseSemver(hyphen[1]);
      const high = parseSemver(hyphen[2]);
      if (!low || !high) return null;
      groups.push([
        { op: '>=', target: low },
        { op: '<=', target: high },
      ]);
      continue;
    }

    const tokens = seg.split(/\s+/).filter(Boolean);
    const comparators: Comparator[] = [];
    for (const tok of tokens) {
      const comps = parseComparatorToken(tok);
      if (!comps) return null;
      comparators.push(...comps);
    }
    groups.push(comparators);
  }
  return groups;
}

function satisfiesComparator(v: SemVer, c: Comparator): boolean {
  const cmp = compareSemver(v, c.target);
  switch (c.op) {
    case '>=': return cmp >= 0;
    case '<=': return cmp <= 0;
    case '>': return cmp > 0;
    case '<': return cmp < 0;
    case '=': return cmp === 0;
  }
}

export function satisfiesRange(versionStr: string, rangeStr: string): boolean {
  const v = parseSemver(versionStr);
  if (!v) return false;
  const groups = parseRangeOrGroups(rangeStr);
  if (!groups) return false;

  return groups.some((andGroup) => {
    const allMatch = andGroup.every((c) => satisfiesComparator(v, c));
    if (!allMatch) return false;
    // SemVer npm rule: prerelease versions only match if a comparator shares the same [major,minor,patch] tuple and has prerelease
    if (v.prerelease.length > 0) {
      return andGroup.some(
        (c) =>
          c.target.prerelease.length > 0 &&
          c.target.major === v.major &&
          c.target.minor === v.minor &&
          c.target.patch === v.patch,
      );
    }
    return true;
  });
}

export function resolveSemverRange(rangeStr: string, versionsBlock: string): RangeResolutionResult {
  const groups = parseRangeOrGroups(rangeStr.trim());
  const lines = versionsBlock
    .split(/\r?\n|,/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (!groups) {
    return {
      validRange: false,
      error: `Invalid SemVer range syntax: "${rangeStr}"`,
      range: rangeStr,
      results: [],
      highestMatch: null,
      lowestMatch: null,
      matchedCount: 0,
    };
  }

  const results: RangeMatchItem[] = lines.map((line) => {
    const parsed = parseSemver(line);
    const ok = parsed ? satisfiesRange(line, rangeStr) : false;
    return { version: line, parsed, satisfies: ok };
  });

  const matchedParsed = results
    .filter((r): r is RangeMatchItem & { parsed: SemVer } => r.satisfies && r.parsed !== null)
    .sort((a, b) => compareSemver(a.parsed, b.parsed));

  return {
    validRange: true,
    range: rangeStr.trim(),
    results,
    lowestMatch: matchedParsed.length > 0 ? matchedParsed[0].parsed.raw : null,
    highestMatch: matchedParsed.length > 0 ? matchedParsed[matchedParsed.length - 1].parsed.raw : null,
    matchedCount: matchedParsed.length,
  };
}

const COMMIT_HEADER_RE = /^([a-z]+)(?:\(([a-zA-Z0-9_./-]+)\))?(!)?:\s+(.+)$/;

export function lintConventionalCommits(commitsText: string): ParsedCommit[] {
  const lines = commitsText.split(/\r?\n/);
  const parsed: ParsedCommit[] = [];

  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (!raw) continue;

    const m = COMMIT_HEADER_RE.exec(raw);
    if (!m) {
      parsed.push({
        lineNumber: i + 1,
        raw,
        valid: false,
        type: 'unknown',
        scope: null,
        breaking: false,
        subject: raw,
        issueRef: null,
        error: 'Must match "<type>(<scope>)?: <description>" (Conventional Commits 1.0.0)',
      });
      continue;
    }

    const type = m[1];
    const scope = m[2] ?? null;
    const breakingBang = Boolean(m[3]);
    const subject = m[4].trim();
    const issueMatch = /\(#(\d+)\)$/.exec(subject);
    const allowed = (ALLOWED_COMMIT_TYPES as readonly string[]).includes(type);

    if (!allowed) {
      parsed.push({
        lineNumber: i + 1,
        raw,
        valid: false,
        type,
        scope,
        breaking: breakingBang,
        subject,
        issueRef: issueMatch ? `#${issueMatch[1]}` : null,
        error: `Unknown commit type "${type}". Allowed: ${ALLOWED_COMMIT_TYPES.join(', ')}`,
      });
      continue;
    }

    if (subject.length > 100) {
      parsed.push({
        lineNumber: i + 1,
        raw,
        valid: false,
        type,
        scope,
        breaking: breakingBang || /BREAKING CHANGE/i.test(subject),
        subject,
        issueRef: issueMatch ? `#${issueMatch[1]}` : null,
        error: `Subject length (${subject.length}) exceeds 100 characters`,
      });
      continue;
    }

    parsed.push({
      lineNumber: i + 1,
      raw,
      valid: true,
      type,
      scope,
      breaking: breakingBang || /BREAKING CHANGE/i.test(subject),
      subject,
      issueRef: issueMatch ? `#${issueMatch[1]}` : null,
    });
  }

  return parsed;
}

export function bumpSemver(current: string, bump: 'major' | 'minor' | 'patch' | 'none'): string {
  const parsed = parseSemver(current) ?? makeSimpleSemver(1, 0, 0);
  if (bump === 'none') return parsed.raw;
  if (bump === 'major') return `${parsed.major + 1}.0.0`;
  if (bump === 'minor') return `${parsed.major}.${parsed.minor + 1}.0`;
  return `${parsed.major}.${parsed.minor}.${parsed.patch + 1}`;
}

export function generateReleaseChangelog(
  currentVersion: string,
  commitsText: string,
  releaseDate = '2026-12-04',
): ChangelogReport {
  const commits = lintConventionalCommits(commitsText);
  const valid = commits.filter((c) => c.valid);
  const invalid = commits.filter((c) => !c.valid);

  const breaking = valid.filter((c) => c.breaking);
  const feat = valid.filter((c) => c.type === 'feat' && !c.breaking);
  const fix = valid.filter((c) => c.type === 'fix' && !c.breaking);
  const perf = valid.filter((c) => c.type === 'perf' && !c.breaking);
  const refactor = valid.filter((c) => c.type === 'refactor' && !c.breaking);
  const other = valid.filter(
    (c) => !c.breaking && !['feat', 'fix', 'perf', 'refactor'].includes(c.type),
  );

  let recommendedBump: ChangelogReport['recommendedBump'] = 'none';
  if (breaking.length > 0) recommendedBump = 'major';
  else if (feat.length > 0) recommendedBump = 'minor';
  else if (fix.length > 0 || perf.length > 0) recommendedBump = 'patch';

  const nextVersion = bumpSemver(currentVersion, recommendedBump);

  const lines: string[] = [
    `## [${nextVersion}] - ${releaseDate}`,
    '',
  ];

  const appendGroup = (heading: string, list: ParsedCommit[]) => {
    if (list.length === 0) return;
    lines.push(`### ${heading}`);
    for (const c of list) {
      const scopePart = c.scope ? `**${c.scope}:** ` : '';
      lines.push(`- ${scopePart}${c.subject}`);
    }
    lines.push('');
  };

  appendGroup('BREAKING CHANGES', breaking);
  appendGroup('Features', feat);
  appendGroup('Bug Fixes', fix);
  appendGroup('Performance Improvements', perf);
  appendGroup('Refactoring', refactor);
  appendGroup('Documentation & Chores', other);

  return {
    currentVersion: parseSemver(currentVersion)?.raw ?? '1.0.0',
    recommendedBump,
    nextVersion,
    commits,
    validCount: valid.length,
    invalidCount: invalid.length,
    breakingCount: breaking.length,
    sections: { breaking, feat, fix, perf, refactor, other },
    markdown: lines.join('\n').trim(),
  };
}
