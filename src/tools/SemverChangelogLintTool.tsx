import { useMemo, useState } from 'react';
import {
  SAMPLE_CONVENTIONAL_COMMITS,
  SEMVER_PRESET_VERSIONS,
  generateReleaseChangelog,
  resolveSemverRange,
} from '../engines/v5/semverChangelogEngine';
import { t, type Lang } from '../i18n/toolsMeta';
import { CopyButton, Panel, SegmentedTabs, StatTile, ToolHeader } from '../components/UiPrimitives';

type SemverTab = 'changelog' | 'range';

export function SemverChangelogLintTool({ lang }: { lang: Lang }) {
  const [tab, setTab] = useState<SemverTab>('changelog');
  const [currentVersion, setCurrentVersion] = useState('4.2.1');
  const [commitsText, setCommitsText] = useState(SAMPLE_CONVENTIONAL_COMMITS);
  const [rangeExpr, setRangeExpr] = useState('^1.2.0 || >=2.0.0 <2.5.0');
  const [versionsText, setVersionsText] = useState(SEMVER_PRESET_VERSIONS);

  const report = useMemo(
    () => generateReleaseChangelog(currentVersion, commitsText),
    [currentVersion, commitsText],
  );

  const rangeResult = useMemo(
    () => resolveSemverRange(rangeExpr, versionsText),
    [rangeExpr, versionsText],
  );

  return (
    <div className="space-y-5">
      <ToolHeader
        code="18"
        accent="cyan"
        title={t(lang, 'SemVer 2.0 Range & Tạo Changelog Conventional Commits', 'SemVer 2.0 Range Resolver & Conventional Commits Changelog')}
        subtitle={t(
          lang,
          'Kiểm duyệt lịch sử commit theo chuẩn Conventional Commits 1.0, tự động tính bước nhảy Major/Minor/Patch và giải toán tử phạm vi SemVer 2.0 (^, ~, ||, prerelease).',
          'Lints Conventional Commits 1.0, computes automatic SemVer bump + Markdown CHANGELOG.md, and resolves complex SemVer 2.0 range expressions (^, ~, ||, prereleases).',
        )}
        actions={
          <CopyButton
            text={report.markdown}
            label={t(lang, 'Chép CHANGELOG.md', 'Copy CHANGELOG.md')}
            copiedLabel={t(lang, 'Đã chép', 'Copied')}
          />
        }
      />

      <SegmentedTabs<SemverTab>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'changelog', label: t(lang, 'Conventional Commits & Changelog', 'Conventional Commits & Release') },
          { value: 'range', label: t(lang, 'Giải Toán Tử Range SemVer 2.0', 'SemVer 2.0 Range Resolver') },
        ]}
      />

      {tab === 'changelog' ? (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatTile
              label={t(lang, 'Phiên Bản Đề Xuất Kế Tiếp', 'Recommended Next Version')}
              value={`v${report.nextVersion}`}
              sub={`${report.currentVersion} → ${report.recommendedBump.toUpperCase()}`}
              tone="cyan"
            />
            <StatTile
              label={t(lang, 'Commit Đạt Chuẩn', 'Valid Commits')}
              value={`${report.validCount} / ${report.commits.length}`}
              sub={t(lang, 'Đúng quy tắc Conventional 1.0', 'Conventional Commits 1.0')}
              tone="emerald"
            />
            <StatTile
              label={t(lang, 'Commit Sai Quy Tắc', 'Lint Violations')}
              value={String(report.invalidCount)}
              sub={report.invalidCount > 0 ? t(lang, 'Cần sửa trước khi merge', 'Fix before release') : 'Zero issues'}
              tone={report.invalidCount > 0 ? 'rose' : 'emerald'}
            />
            <StatTile
              label="Breaking Changes"
              value={String(report.breakingCount)}
              sub={report.breakingCount > 0 ? t(lang, 'Kích hoạt nâng MAJOR', 'Triggers MAJOR bump') : 'Backwards compatible'}
              tone={report.breakingCount > 0 ? 'amber' : 'default'}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <Panel title={t(lang, 'Phiên Bản Hiện Tại & Danh Sách Commit', 'Current Version & Commit Log')} className="lg:col-span-6">
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <label className="text-xs font-medium text-[var(--text-secondary)] shrink-0">
                    {t(lang, 'Version hiện tại:', 'Current SemVer:')}
                  </label>
                  <input
                    type="text"
                    value={currentVersion}
                    onChange={(e) => setCurrentVersion(e.target.value)}
                    className="input-pro w-36 rounded-lg px-3 py-1.5 font-mono-num text-xs"
                  />
                </div>
                <textarea
                  rows={10}
                  value={commitsText}
                  onChange={(e) => setCommitsText(e.target.value)}
                  className="input-pro w-full rounded-lg p-3 font-mono-num text-xs leading-relaxed"
                />
                <div className="space-y-1.5">
                  {report.commits.map((c) => (
                    <div
                      key={`${c.lineNumber}-${c.raw}`}
                      className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-mono-num flex items-start justify-between gap-2 ${
                        c.valid
                          ? 'bg-[var(--bg-elevated)]/40 border-[var(--border-hairline)]'
                          : 'bg-[var(--accent-rose-soft)] border-rose-500/30 text-accent-rose'
                      }`}
                    >
                      <span className="truncate">
                        L{c.lineNumber}: {c.raw}
                      </span>
                      <span className={`shrink-0 font-bold ${c.valid ? 'text-accent-emerald' : 'text-accent-rose'}`}>
                        {c.valid ? (c.breaking ? 'MAJOR!' : c.type.toUpperCase()) : 'INVALID'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </Panel>

            <Panel title="Generated CHANGELOG.md" className="lg:col-span-6">
              <pre className="p-3.5 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] font-mono-num text-xs whitespace-pre-wrap leading-relaxed min-h-[260px]">
                {report.markdown}
              </pre>
            </Panel>
          </div>
        </>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Panel title={t(lang, 'Biểu Thức Range & Danh Sách Phiên Bản', 'SemVer Range & Candidate Versions')} className="lg:col-span-5">
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-[var(--text-secondary)] mb-1">
                  {t(lang, 'Biểu thức SemVer Range', 'SemVer 2.0 Range Expression')}
                </label>
                <input
                  type="text"
                  value={rangeExpr}
                  onChange={(e) => setRangeExpr(e.target.value)}
                  className="input-pro w-full rounded-lg px-3 py-2 font-mono-num text-sm"
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {['^1.2.0', '~1.2.0', '>=1.0.0 <2.0.0', '1.x || 2.1.x', '^1.0.0-alpha.1'].map((ex) => (
                  <button
                    key={ex}
                    type="button"
                    onClick={() => setRangeExpr(ex)}
                    className="font-mono-num text-[11px] px-2 py-1 rounded bg-[var(--bg-elevated)] border border-[var(--border-hairline)] cursor-pointer hover:border-[var(--border-strong)]"
                  >
                    {ex}
                  </button>
                ))}
              </div>
              <textarea
                rows={10}
                value={versionsText}
                onChange={(e) => setVersionsText(e.target.value)}
                className="input-pro w-full rounded-lg p-3 font-mono-num text-xs"
              />
            </div>
          </Panel>

          <Panel title={t(lang, 'Kết Quả Khớp SemVer', 'Resolved Matches')} className="lg:col-span-7">
            <div className="grid grid-cols-3 gap-2.5 mb-4">
              <StatTile label="Matched" value={`${rangeResult.matchedCount} / ${rangeResult.results.length}`} tone="cyan" />
              <StatTile label="Lowest" value={rangeResult.lowestMatch ?? 'None'} />
              <StatTile label="Highest" value={rangeResult.highestMatch ?? 'None'} tone="emerald" />
            </div>
            {!rangeResult.validRange && rangeResult.error && (
              <div className="p-3 rounded-lg bg-[var(--accent-rose-soft)] text-accent-rose text-xs mb-3">
                {rangeResult.error}
              </div>
            )}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono-num text-xs">
              {rangeResult.results.map((item) => (
                <div
                  key={item.version}
                  className={`px-3 py-2 rounded-lg border flex items-center justify-between ${
                    item.satisfies
                      ? 'bg-[var(--accent-emerald-soft)] border-emerald-600/35 text-accent-emerald font-semibold'
                      : 'bg-[var(--bg-elevated)]/40 border-[var(--border-hairline)] text-[var(--text-muted)]'
                  }`}
                >
                  <span>{item.version}</span>
                  <span className="text-[10px]">{item.satisfies ? 'MATCH' : 'NO'}</span>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      )}
    </div>
  );
}
