import { useMemo, useState } from 'react';
import {
  SAMPLE_COMPOSE_HARDENED,
  SAMPLE_COMPOSE_RISKY,
  SAMPLE_DOCKERFILE_HARDENED,
  SAMPLE_DOCKERFILE_RISKY,
  lintDockerCompose,
  lintDockerfile,
  type LintTarget,
} from '../engines/v5/dockerComposeLintEngine';
import { t, type Lang } from '../i18n/toolsMeta';
import { CopyButton, Panel, SegmentedTabs, StatTile, ToolHeader } from '../components/UiPrimitives';

export function DockerComposeLintTool({ lang }: { lang: Lang }) {
  const [target, setTarget] = useState<LintTarget>('dockerfile');
  const [dockerfileSrc, setDockerfileSrc] = useState(SAMPLE_DOCKERFILE_RISKY);
  const [composeSrc, setComposeSrc] = useState(SAMPLE_COMPOSE_RISKY);

  const report = useMemo(
    () => (target === 'dockerfile' ? lintDockerfile(dockerfileSrc) : lintDockerCompose(composeSrc)),
    [target, dockerfileSrc, composeSrc],
  );

  const activeSrc = target === 'dockerfile' ? dockerfileSrc : composeSrc;
  const setActiveSrc = target === 'dockerfile' ? setDockerfileSrc : setComposeSrc;

  const summaryReportText = useMemo(
    () =>
      [
        `TVT Docker Linter (${target.toUpperCase()}) — Score ${report.overallScore}/100 (Grade ${report.grade})`,
        ...report.issues.map((i) => `[${i.severity}] ${i.id} L${i.line}: ${i.titleEn} -> ${i.fixEn}`),
      ].join('\n'),
    [target, report],
  );

  const scoreTone = report.overallScore >= 85 ? 'emerald' : report.overallScore >= 60 ? 'amber' : 'rose';

  return (
    <div className="space-y-5">
      <ToolHeader
        code="21"
        accent="cyan"
        title={t(lang, 'Kiểm Toán Bảo Mật & Tối Ưu Dung Lượng Dockerfile / Compose', 'Dockerfile & Docker Compose Security/Size Static Linter')}
        subtitle={t(
          lang,
          'Quét tĩnh chuẩn CIS Docker Benchmark & Hadolint: bắt lỗi root USER, lộ secret ENV, curl|sh, thiếu multi-stage, privileged: true, mount docker.sock và mở cổng DB 0.0.0.0.',
          'Static CIS Docker Benchmark & Hadolint analyzer catching root containers, hardcoded secrets, curl|sh, missing multi-stage builds, privileged mode, docker.sock mounts, and open DB ports.',
        )}
        actions={
          <CopyButton
            text={summaryReportText}
            label={t(lang, 'Chép Báo Cáo Audit', 'Copy Audit Report')}
            copiedLabel={t(lang, 'Đã chép', 'Copied')}
          />
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs<LintTarget>
          value={target}
          onChange={setTarget}
          options={[
            { value: 'dockerfile', label: 'Dockerfile Linter' },
            { value: 'compose', label: 'docker-compose.yml Linter' },
          ]}
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() =>
              setActiveSrc(target === 'dockerfile' ? SAMPLE_DOCKERFILE_RISKY : SAMPLE_COMPOSE_RISKY)
            }
            className="px-2.5 py-1.5 rounded-lg text-xs border border-rose-500/35 bg-[var(--accent-rose-soft)] text-accent-rose cursor-pointer"
          >
            {t(lang, 'Nạp Mẫu Lỗi Bảo Mật', 'Load Risky Sample')}
          </button>
          <button
            type="button"
            onClick={() =>
              setActiveSrc(target === 'dockerfile' ? SAMPLE_DOCKERFILE_HARDENED : SAMPLE_COMPOSE_HARDENED)
            }
            className="px-2.5 py-1.5 rounded-lg text-xs border border-emerald-600/35 bg-[var(--accent-emerald-soft)] text-accent-emerald cursor-pointer"
          >
            {t(lang, 'Nạp Mẫu Chuẩn Production A+', 'Load Hardened A+ Sample')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile label={t(lang, 'Điểm Tổng Thể', 'Overall Grade')} value={`${report.overallScore}/100 · ${report.grade}`} sub={`Security ${report.securityScore} · Size ${report.sizeScore}`} tone={scoreTone} />
        <StatTile label={t(lang, 'Số Lỗi Phát Hiện', 'Findings')} value={String(report.issues.length)} sub={`${report.issues.filter((i) => i.severity === 'CRITICAL' || i.severity === 'HIGH').length} Critical/High`} tone={report.issues.length === 0 ? 'emerald' : 'rose'} />
        <StatTile label={target === 'dockerfile' ? 'Build Stages' : 'Services'} value={String(report.stageCount)} sub={target === 'dockerfile' ? `${report.runLayerCount} RUN layers` : 'Compose services'} tone="cyan" />
        <StatTile label={t(lang, 'Tiết Kiệm Dung Lượng', 'Est. Image Savings')} value={report.estimatedSavedMb > 0 ? `-${report.estimatedSavedMb} MB` : 'Optimal'} sub={t(lang, 'Nhờ multi-stage & dọn apt cache', 'Via multi-stage & cache cleanup')} tone="amber" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Panel title={target === 'dockerfile' ? 'Dockerfile Source' : 'docker-compose.yml Source'} className="lg:col-span-6">
          <textarea
            rows={15}
            value={activeSrc}
            onChange={(e) => setActiveSrc(e.target.value)}
            className="input-pro w-full rounded-lg p-3 font-mono-num text-xs leading-relaxed"
          />
        </Panel>

        <Panel title={t(lang, 'Danh Sách Lỗ Hổng & Đề Xuất Sửa', 'Security & Image-Size Findings')} className="lg:col-span-6">
          {report.issues.length === 0 ? (
            <div className="p-4 rounded-lg bg-[var(--accent-emerald-soft)] border border-emerald-600/35 text-xs font-semibold text-accent-emerald">
              {t(lang, 'Đạt điểm tuyệt đối A+! Không phát hiện vi phạm bảo mật hoặc phình image.', 'Perfect A+ score! Zero security or container bloat violations detected.')}
            </div>
          ) : (
            <div className="space-y-2.5 max-h-[380px] overflow-y-auto">
              {report.issues.map((issue, idx) => (
                <div
                  key={`${issue.id}-${idx}`}
                  className={`p-3 rounded-lg border text-xs ${
                    issue.severity === 'CRITICAL' || issue.severity === 'HIGH'
                      ? 'bg-[var(--accent-rose-soft)] border-rose-500/30'
                      : 'bg-[var(--accent-amber-soft)] border-amber-500/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-mono-num text-[11px] font-bold">
                    <span>{issue.id} · {issue.severity} · {issue.category}</span>
                    <span className="text-[var(--text-muted)]">Line {issue.line}</span>
                  </div>
                  <div className="font-semibold text-[var(--text-primary)] mt-1">
                    {lang === 'vi' ? issue.titleVi : issue.titleEn}
                  </div>
                  <div className="font-mono-num text-[11px] text-[var(--text-muted)] mt-1 truncate">
                    {issue.snippet}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] mt-1">
                    {t(lang, 'Khắc phục:', 'Fix:')} {lang === 'vi' ? issue.fixVi : issue.fixEn}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
