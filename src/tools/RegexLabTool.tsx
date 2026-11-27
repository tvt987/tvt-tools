import { useMemo, useState } from 'react';
import {
  REGEX_PRESETS,
  analyzeRedosRisk,
  executeRegex,
  type RegexMatchItem,
} from '../engines/regexLab';
import { t, type Lang } from '../i18n/toolsMeta';
import { IconAlert, IconCheck } from '../components/Icons';
import {
  CopyButton,
  Panel,
  SegmentedTabs,
  StatTile,
  ToolHeader,
} from '../components/UiPrimitives';

const FLAG_OPTIONS = ['g', 'i', 'm', 's', 'u'] as const;

interface HighlightSegment {
  text: string;
  matchIndex: number | null;
}

function buildHighlightSegments(text: string, matches: RegexMatchItem[]): HighlightSegment[] {
  if (matches.length === 0) return [{ text, matchIndex: null }];
  const segments: HighlightSegment[] = [];
  let cursor = 0;
  matches.forEach((m, idx) => {
    if (m.index > cursor) {
      segments.push({ text: text.slice(cursor, m.index), matchIndex: null });
    }
    if (m.end > m.index) {
      segments.push({ text: text.slice(m.index, m.end), matchIndex: idx });
      cursor = m.end;
    }
  });
  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), matchIndex: null });
  }
  return segments;
}

export function RegexLabTool({ lang }: { lang: Lang }) {
  const defaultPreset = REGEX_PRESETS[0];
  const [pattern, setPattern] = useState(defaultPreset.pattern);
  const [flags, setFlags] = useState(defaultPreset.flags);
  const [testText, setTestText] = useState(defaultPreset.sample);
  const [replacement, setReplacement] = useState('[PHONE:$1-$2]');
  const [presetFilter, setPresetFilter] = useState<'ALL' | 'VN' | 'DEV'>('ALL');
  const [activePresetId, setActivePresetId] = useState<string>(defaultPreset.id);

  const toggleFlag = (flag: string) => {
    setFlags((prev) => (prev.includes(flag) ? prev.replace(flag, '') : prev + flag));
  };

  const applyPreset = (id: string) => {
    const found = REGEX_PRESETS.find((p) => p.id === id);
    if (!found) return;
    setActivePresetId(found.id);
    setPattern(found.pattern);
    setFlags(found.flags);
    setTestText(found.sample);
  };

  const execResult = useMemo(
    () => executeRegex(pattern, flags, testText, replacement),
    [pattern, flags, testText, replacement],
  );

  const redos = useMemo(() => analyzeRedosRisk(pattern), [pattern]);
  const segments = useMemo(
    () => buildHighlightSegments(testText, execResult.matches),
    [testText, execResult.matches],
  );

  const filteredPresets = useMemo(
    () =>
      presetFilter === 'ALL'
        ? REGEX_PRESETS
        : REGEX_PRESETS.filter((p) => p.category === presetFilter),
    [presetFilter],
  );

  const redosTone =
    redos.level === 'SAFE'
      ? 'emerald'
      : redos.level === 'LOW' || redos.level === 'MEDIUM'
        ? 'amber'
        : 'rose';

  return (
    <div>
      <ToolHeader
        code="08"
        accent="cyan"
        title={t(lang, 'Trình Gỡ Lỗi Regex & Cảnh Báo ReDoS', 'Visual Regex & ReDoS Security Lab')}
        subtitle={t(
          lang,
          'Highlight trực quan từng vùng khớp, trích xuất bảng Capture Groups, xem trước chuỗi Replace trực tiếp, quét tĩnh lỗ hổng ReDoS và 12 mẫu VN/Dev chuẩn.',
          'Interactive regex workbench with JSX match highlighting, capture-group matrix, live replacement preview, static ReDoS catastrophic-backtracking analyzer, and 12 presets.',
        )}
        actions={
          <button
            type="button"
            onClick={() => {
              setActivePresetId('');
              setPattern('^([a-zA-Z0-9]+)+$');
              setFlags('g');
              setTestText('aaaaaaaaaaaaaaaaaaaa!');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 px-3 py-1.5 text-xs font-medium cursor-pointer"
          >
            <IconAlert className="w-3.5 h-3.5" />
            {t(lang, 'Thử mẫu lỗi ReDoS', 'Test ReDoS Vulnerability')}
          </button>
        }
      />

      {/* Pattern Bar */}
      <Panel
        title={t(lang, 'Biểu thức chính quy & Cờ (Flags)', 'Regular Expression & Flags')}
        className="mb-5"
        right={<CopyButton text={`/${pattern}/${flags}`} label="Copy Regex" copiedLabel="Copied" />}
      >
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="flex-1 flex items-center rounded-lg input-pro px-3 py-2 font-mono-num text-sm">
            <span className="text-[var(--text-muted)] select-none mr-1">/</span>
            <input
              type="text"
              value={pattern}
              onChange={(e) => {
                setActivePresetId('');
                setPattern(e.target.value);
              }}
              spellCheck={false}
              className="flex-1 bg-transparent text-[var(--text-primary)] focus:outline-none min-w-0"
              placeholder="Enter regular expression..."
            />
            <span className="text-[var(--text-muted)] select-none ml-1">/{flags}</span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {FLAG_OPTIONS.map((f) => {
              const on = flags.includes(f);
              return (
                <button
                  key={f}
                  type="button"
                  onClick={() => toggleFlag(f)}
                  className={`w-9 h-10 rounded-lg font-mono-num text-xs font-bold border transition-colors cursor-pointer ${
                    on
                      ? 'border-cyan-500 bg-cyan-500/15 text-cyan-500'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {f}
                </button>
              );
            })}
          </div>
        </div>

        {!execResult.valid && (
          <div className="mt-2 text-xs font-mono-num text-rose-500">{execResult.error}</div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
          <StatTile
            label={t(lang, 'Số kết quả khớp', 'Total Matches')}
            value={String(execResult.matches.length)}
            sub={execResult.truncated ? 'Capped at 500' : 'Exact scan'}
            tone="cyan"
          />
          <StatTile
            label="ReDoS Security"
            value={redos.level}
            sub={`Risk Score: ${redos.score}/100`}
            tone={redosTone}
          />
          <StatTile
            label={t(lang, 'Số cảnh báo ReDoS', 'ReDoS Findings')}
            value={String(redos.findings.length)}
            tone={redos.findings.length === 0 ? 'emerald' : 'rose'}
          />
          <StatTile
            label="Active Flags"
            value={`/${flags || '—'}`}
            sub="ECMAScript RegExp"
          />
        </div>

        {/* ReDoS Diagnostic Box */}
        {redos.findings.length > 0 ? (
          <div className="mt-4 space-y-2">
            {redos.findings.map((f, idx) => (
              <div
                key={`${f.rule}-${idx}`}
                className="rounded-lg border border-rose-500/35 bg-rose-500/10 p-3 text-xs space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono-num font-bold text-rose-400">
                    [{f.severity}] {f.rule}
                  </span>
                  <code className="font-mono-num px-1.5 py-0.5 rounded bg-rose-950/60 text-rose-200">
                    {f.snippet}
                  </code>
                </div>
                <p className="text-[var(--text-secondary)]">{f.explanation}</p>
                <p className="text-emerald-500 font-medium">Fix: {f.mitigation}</p>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-500 flex items-center gap-2">
            <IconCheck className="w-4 h-4 shrink-0" />
            <span>
              {t(
                lang,
                'Không phát hiện mẫu gây suy biến backtracking (ReDoS SAFE).',
                'Static ReDoS analyzer detected no catastrophic backtracking patterns (SAFE).',
              )}
            </span>
          </div>
        )}
      </Panel>

      {/* Presets Strip */}
      <Panel
        title={t(lang, 'Thư viện 12 mẫu Regex thực chiến (Việt Nam & Engineering)', '12 Production Presets (VN & Dev)')}
        className="mb-5"
        right={
          <SegmentedTabs<'ALL' | 'VN' | 'DEV'>
            value={presetFilter}
            onChange={setPresetFilter}
            options={[
              { value: 'ALL', label: 'All (12)' },
              { value: 'VN', label: 'VN (5)' },
              { value: 'DEV', label: 'Dev (7)' },
            ]}
          />
        }
      >
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
          {filteredPresets.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p.id)}
              className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                activePresetId === p.id
                  ? 'border-cyan-500 bg-cyan-500/12 text-[var(--text-primary)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]/60 text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-semibold truncate">{p.name}</span>
                <span className="font-mono-num text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-surface)] text-[var(--text-muted)]">
                  {p.category}
                </span>
              </div>
              <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">{p.description}</div>
            </button>
          ))}
        </div>
      </Panel>

      {/* Main Split: Test Input + Highlight & Replace + Capture Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 space-y-4">
          <Panel title={t(lang, 'Chuỗi kiểm thử & Highlight trực quan', 'Test String & Live Visual Highlight')}>
            <textarea
              rows={5}
              value={testText}
              onChange={(e) => setTestText(e.target.value)}
              spellCheck={false}
              className="input-pro w-full rounded-lg p-3 font-mono-num text-xs mb-3"
            />
            <div className="text-[11px] font-mono-num uppercase text-[var(--text-muted)] mb-1.5">
              {t(lang, 'Kết quả tô sáng khớp mẫu', 'Highlighted Match View')}
            </div>
            <div className="rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] p-3 font-mono-num text-xs whitespace-pre-wrap break-words leading-6">
              {segments.map((seg, i) =>
                seg.matchIndex === null ? (
                  <span key={i}>{seg.text}</span>
                ) : (
                  <mark
                    key={i}
                    className={`rounded px-1 py-0.5 font-semibold ${
                      seg.matchIndex % 2 === 0
                        ? 'bg-cyan-500/25 text-cyan-300 border border-cyan-500/40'
                        : 'bg-amber-500/25 text-amber-300 border border-amber-500/40'
                    }`}
                  >
                    {seg.text}
                  </mark>
                ),
              )}
            </div>
          </Panel>

          <Panel
            title={t(lang, 'Thay thế trực tiếp (Live Replace)', 'Live Replace Preview')}
            right={<CopyButton text={execResult.replacedText} label="Copy Result" copiedLabel="Copied" />}
          >
            <input
              type="text"
              value={replacement}
              onChange={(e) => setReplacement(e.target.value)}
              placeholder="$1-$2"
              className="input-pro w-full rounded-lg px-3 py-2 font-mono-num text-xs mb-3"
            />
            <div className="rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] p-3 font-mono-num text-xs whitespace-pre-wrap break-words">
              {execResult.replacedText}
            </div>
          </Panel>
        </div>

        <div className="lg:col-span-6">
          <Panel title={t(lang, `Bảng Capture Groups (${execResult.matches.length})`, `Capture Groups Table (${execResult.matches.length})`)}>
            {execResult.matches.length === 0 ? (
              <div className="py-12 text-center text-xs text-[var(--text-muted)]">
                {t(lang, 'Chưa có chuỗi con nào khớp biểu thức.', 'No matches found in test string.')}
              </div>
            ) : (
              <div className="overflow-x-auto -mx-4 max-h-[460px]">
                <table className="w-full text-xs font-mono-num">
                  <thead className="sticky top-0 bg-[var(--bg-elevated)] hairline-b text-[11px] uppercase text-[var(--text-muted)]">
                    <tr>
                      <th className="text-left px-3 py-2">#</th>
                      <th className="text-left px-3 py-2">Span</th>
                      <th className="text-left px-3 py-2">Full Match</th>
                      <th className="text-left px-3 py-2">Groups ($1..$n)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {execResult.matches.map((m, idx) => (
                      <tr key={`${m.index}-${idx}`} className="hairline-b hover:bg-[var(--bg-elevated)]/40 align-top">
                        <td className="px-3 py-2 text-[var(--text-muted)]">{idx + 1}</td>
                        <td className="px-3 py-2 text-[var(--text-secondary)]">
                          {m.index}..{m.end}
                        </td>
                        <td className="px-3 py-2 text-cyan-500 font-semibold break-all">
                          {m.fullMatch}
                        </td>
                        <td className="px-3 py-2 space-y-1">
                          {m.groups.length === 0 ? (
                            <span className="text-[var(--text-muted)]">—</span>
                          ) : (
                            m.groups.map((g, gi) => (
                              <div key={gi} className="text-[11px]">
                                <span className="text-amber-500">${gi + 1}:</span>{' '}
                                <span className="text-[var(--text-primary)]">{g ?? 'undefined'}</span>
                              </div>
                            ))
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}
