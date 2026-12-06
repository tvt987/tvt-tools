import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TOOLS_META } from '../../i18n/toolsMeta';

const ROOT_DIR = resolve(process.cwd());
const SRC_DIR = join(ROOT_DIR, 'src');

function collectFiles(dir: string, exts: string[]): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const st = statSync(full);
    if (st.isDirectory()) {
      if (entry === 'node_modules' || entry === 'dist' || entry === '__tests__') continue;
      results.push(...collectFiles(full, exts));
    } else if (exts.some((ext) => full.endsWith(ext))) {
      results.push(full);
    }
  }
  return results;
}

const ALL_SOURCE_FILES = collectFiles(SRC_DIR, ['.ts', '.tsx', '.css']);

// Extended pictographic / emoji ranges forbidden across UI and engine output
const EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;

describe('v9.0 Security (Zero-SAST), Zero-Emoji/Dingbat, Strict OWASP CSP & 38-Tool Integrity Guards', () => {
  it('registers exactly 38 Free Pro Tools: 22 ENGINEERING + 16 BUSINESS with unique slugs and 01..38 indices', () => {
    expect(TOOLS_META).toHaveLength(38);
    const slugs = new Set(TOOLS_META.map((m) => m.slug));
    expect(slugs.size).toBe(38);

    const eng = TOOLS_META.filter((m) => m.category === 'engineering');
    const biz = TOOLS_META.filter((m) => m.category === 'business');
    expect(eng).toHaveLength(22);
    expect(biz).toHaveLength(16);

    const indices = TOOLS_META.map((m) => m.index);
    for (let i = 1; i <= 38; i++) {
      expect(indices).toContain(String(i).padStart(2, '0'));
    }
  });

  it('registers all 15 brand-new v5.0 slugs with exact required groups and categories', () => {
    const expectedEng = [
      'cidr-subnet-viz',
      'cron-quartz-sim',
      'semver-changelog-lint',
      'base64-hex-codec',
      'csp-cors-builder',
      'docker-compose-lint',
      'graphql-schema-diff',
      'hash-hmac-workbench',
    ];
    const expectedBiz = [
      'saas-unit-econ',
      'cloud-finops-tco',
      'sla-uptime-budget',
      'vn-bhxh-si-2026',
      'fx-remittance-calc',
      'equity-esop-model',
      'meeting-tz-overlap',
    ];

    for (const slug of expectedEng) {
      const m = TOOLS_META.find((t) => t.slug === slug);
      expect(m, `Missing engineering slug ${slug}`).toBeDefined();
      expect(m?.group).toBe('ENGINEERING');
      expect(m?.category).toBe('engineering');
    }
    for (const slug of expectedBiz) {
      const m = TOOLS_META.find((t) => t.slug === slug);
      expect(m, `Missing business slug ${slug}`).toBeDefined();
      expect(m?.group).toBe('BUSINESS');
      expect(m?.category).toBe('business');
    }
  });

  it('ensures every tool has complete bilingual VI and EN metadata and at least 3 keywords', () => {
    for (const tool of TOOLS_META) {
      expect(tool.nameVi.trim().length).toBeGreaterThan(3);
      expect(tool.nameEn.trim().length).toBeGreaterThan(3);
      expect(tool.descVi.trim().length).toBeGreaterThan(15);
      expect(tool.descEn.trim().length).toBeGreaterThan(15);
      expect(tool.keywords.length).toBeGreaterThanOrEqual(3);
      expect(tool.badges.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('enforces ZERO innerHTML / dangerouslySetInnerHTML sinks across all production source files', () => {
    const violations: string[] = [];
    for (const file of ALL_SOURCE_FILES) {
      if (file.endsWith('.test.ts')) continue;
      const content = readFileSync(file, 'utf8');
      if (/\bdangerouslySetInnerHTML\b/.test(content) || /\.innerHTML\s*=/.test(content)) {
        violations.push(file);
      }
    }
    expect(violations).toEqual([]);
  });

  it('enforces ZERO eval(), new Function(), or document.write() across all production source files', () => {
    const violations: string[] = [];
    for (const file of ALL_SOURCE_FILES) {
      if (file.endsWith('.test.ts')) continue;
      const content = readFileSync(file, 'utf8');
      if (/\beval\s*\(/.test(content) || /\bnew\s+Function\s*\(/.test(content) || /\bdocument\.write\s*\(/.test(content)) {
        violations.push(file);
      }
    }
    expect(violations).toEqual([]);
  });

  it('enforces ZERO UI emojis and dingbats across all v5/v6/v7/v8/v9 engines, all 38 tool components, App.tsx, and index.html', () => {
    const violations: string[] = [];
    const checkedFiles = [
      join(ROOT_DIR, 'index.html'),
      join(SRC_DIR, 'App.tsx'),
      join(SRC_DIR, 'i18n', 'toolsMeta.ts'),
      ...collectFiles(join(SRC_DIR, 'tools'), ['.tsx']),
      ...collectFiles(join(SRC_DIR, 'engines', 'v5'), ['.ts']),
      ...collectFiles(join(SRC_DIR, 'engines', 'v6'), ['.ts']),
      ...collectFiles(join(SRC_DIR, 'engines', 'v7'), ['.ts']),
      ...collectFiles(join(SRC_DIR, 'engines', 'v8'), ['.ts']),
      ...collectFiles(join(SRC_DIR, 'engines', 'v9'), ['.ts']),
      ...collectFiles(join(SRC_DIR, 'components'), ['.tsx', '.ts']),
    ];

    for (const file of checkedFiles) {
      const content = readFileSync(file, 'utf8');
      if (EMOJI_RE.test(content)) {
        violations.push(file);
      }
    }
    expect(violations).toEqual([]);
  });

  it('preserves Strict OWASP Content-Security-Policy and Referrer-Policy in index.html', () => {
    const html = readFileSync(join(ROOT_DIR, 'index.html'), 'utf8');
    expect(html).toContain('http-equiv="Content-Security-Policy"');
    expect(html).toContain("default-src 'self'");
    expect(html).toContain("script-src 'self'");
    expect(html).toContain("object-src 'none'");
    expect(html).toContain("base-uri 'self'");
    expect(html).toContain("form-action 'self'");
    expect(html).not.toContain('unsafe-eval');
    expect(html).not.toContain('fonts.googleapis.com');
    expect(html).not.toContain('fonts.gstatic.com');
    expect(html).toContain('strict-origin-when-cross-origin');
    expect(html).toContain('v9.0');
    expect(html).toContain('38');
  });

  it('lazy-loads all 38 tool views via React.lazy in App.tsx for lean initial entry JS', () => {
    const appSrc = readFileSync(join(SRC_DIR, 'App.tsx'), 'utf8');
    const lazyImports = appSrc.match(/lazy\(\(\)\s*=>\s*[\r\n\s]*import\('\.\/tools\//g) ?? [];
    expect(lazyImports.length).toBe(38);
    for (const tool of TOOLS_META) {
      expect(appSrc).toContain(`case '${tool.slug}':`);
    }
  });

  it('wires all 38 tool slugs into Icons.tsx ToolIcon switch', () => {
    const iconsSrc = readFileSync(join(SRC_DIR, 'components', 'Icons.tsx'), 'utf8');
    for (const tool of TOOLS_META) {
      expect(iconsSrc).toContain(`case '${tool.slug}':`);
    }
  });

  it('verifies package.json version is bumped to 9.0.0', () => {
    const pkg = JSON.parse(readFileSync(join(ROOT_DIR, 'package.json'), 'utf8')) as { version: string };
    expect(pkg.version).toBe('9.0.0');
  });
});
