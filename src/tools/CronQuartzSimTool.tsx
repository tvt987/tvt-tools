import { useMemo, useState } from 'react';
import {
  CRON_PRESETS,
  CRON_ZONES,
  computeNextExecutions,
  generateK8sCronJobYaml,
} from '../engines/v5/cronQuartzEngine';
import { t, type Lang } from '../i18n/toolsMeta';
import { CopyButton, Panel, StatTile, ToolHeader } from '../components/UiPrimitives';

export function CronQuartzSimTool({ lang }: { lang: Lang }) {
  const [expression, setExpression] = useState(CRON_PRESETS[0].expression);
  const [jobName, setJobName] = useState(CRON_PRESETS[0].jobName);
  const [image, setImage] = useState(CRON_PRESETS[0].image);
  const [timeZone, setTimeZone] = useState('Asia/Ho_Chi_Minh');

  const sim = useMemo(() => computeNextExecutions(expression, 20), [expression]);
  const k8sYaml = useMemo(
    () => generateK8sCronJobYaml(expression, jobName, image, timeZone),
    [expression, jobName, image, timeZone],
  );

  const firstRow = sim.rows[0];
  const quietZoneCount = firstRow
    ? firstRow.perZone.filter((z) => z.band === 'QUIET').length
    : 0;

  return (
    <div className="space-y-5">
      <ToolHeader
        code="17"
        accent="cyan"
        title={t(lang, 'Mô Phỏng Cron / K8s CronJob & 20 Lần Chạy Đa Múi Giờ', 'Cron / K8s CronJob Translator & 20-Run Multi-TZ Simulator')}
        subtitle={t(
          lang,
          'Dịch biểu thức Cron 5-trường (UNIX/K8s) & 6-trường (Quartz L, #) sang tiếng Việt/Anh, tính 20 mốc thực thi tiếp theo đa múi giờ và sinh YAML K8s CronJob.',
          'Translates 5-field UNIX/K8s & 6-field Quartz (L, #) cron expressions, simulates the next 20 timestamps across global timezones, and builds K8s CronJob YAML.',
        )}
        actions={
          <CopyButton
            text={k8sYaml}
            label={t(lang, 'Chép K8s YAML', 'Copy K8s YAML')}
            copiedLabel={t(lang, 'Đã chép', 'Copied')}
          />
        }
      />

      <div className="flex flex-wrap gap-2">
        {CRON_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => {
              setExpression(p.expression);
              setJobName(p.jobName);
              setImage(p.image);
            }}
            className="px-2.5 py-1.5 rounded-lg text-xs border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            {lang === 'vi' ? p.labelVi : p.labelEn}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile
          label={t(lang, 'Cú Pháp & Chuẩn Cron', 'Cron Dialect & Status')}
          value={sim.parsed.valid ? (sim.parsed.dialect === 'quartz-6' ? 'QUARTZ 6-FIELD' : 'UNIX / K8S 5-FIELD') : 'INVALID'}
          sub={sim.parsed.valid ? sim.parsed.normalized : sim.parsed.error}
          tone={sim.parsed.valid ? 'cyan' : 'rose'}
        />
        <StatTile
          label={t(lang, 'Lần Chạy Kế Tiếp (UTC)', 'Next Run (UTC)')}
          value={firstRow ? firstRow.isoUtc.slice(5, 16).replace('T', ' ') : '-'}
          sub={firstRow ? firstRow.isoUtc : '-'}
          tone="emerald"
        />
        <StatTile
          label={t(lang, 'Số Mốc Mô Phỏng', 'Simulated Runs')}
          value={`${sim.rows.length} / 20`}
          sub={t(lang, 'Mốc thời gian chính xác từng phút/giây', 'Deterministic UTC projection')}
        />
        <StatTile
          label={t(lang, 'Vùng Tĩnh Bảo Trì (00-06h)', 'Quiet Maintenance Zones')}
          value={`${quietZoneCount} / ${CRON_ZONES.length}`}
          sub={t(lang, 'Số múi giờ ngoài giờ cao điểm', 'Zones in low-traffic window')}
          tone="amber"
        />
      </div>

      <Panel title={t(lang, 'Biểu Thức Cron & Diễn Giải Tự Nhiên', 'Cron Expression & Human Translation')}>
        <div className="space-y-3">
          <input
            type="text"
            value={expression}
            onChange={(e) => setExpression(e.target.value)}
            className="input-pro w-full rounded-lg px-4 py-2.5 font-mono-num text-base font-semibold tracking-wider"
            placeholder="*/15 9-17 * * 1-5"
          />
          {sim.parsed.valid ? (
            <div className="p-3.5 rounded-lg bg-[var(--accent-cyan-soft)] border border-cyan-600/30">
              <div className="text-xs font-mono-num uppercase text-accent-cyan mb-1">
                {t(lang, 'Diễn giải lịch chạy:', 'Schedule Translation:')}
              </div>
              <div className="text-sm font-semibold text-[var(--text-primary)]">
                {lang === 'vi' ? sim.parsed.humanVi : sim.parsed.humanEn}
              </div>
            </div>
          ) : (
            <div className="p-3 rounded-lg bg-[var(--accent-rose-soft)] border border-rose-500/30 text-xs text-accent-rose">
              {sim.parsed.error}
            </div>
          )}
        </div>
      </Panel>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Panel title={t(lang, '20 Lần Chạy Kế Tiếp & So Sánh Đa Múi Giờ', 'Next 20 Executions Across Global Timezones')} className="lg:col-span-8">
          <div className="overflow-x-auto max-h-[420px]">
            <table className="w-full text-[11px] font-mono-num border-collapse">
              <thead className="sticky top-0 bg-[var(--bg-surface)]">
                <tr className="hairline-b text-[var(--text-muted)] text-left">
                  <th className="py-2 pr-2">#</th>
                  {CRON_ZONES.map((z) => (
                    <th key={z.id} className="py-2 pr-2 whitespace-nowrap">{z.shortCode}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-hairline)]">
                {sim.rows.map((row) => (
                  <tr key={row.index}>
                    <td className="py-1.5 pr-2 text-[var(--text-muted)]">{String(row.index).padStart(2, '0')}</td>
                    {row.perZone.map((cell) => (
                      <td key={cell.zoneId} className="py-1.5 pr-2 whitespace-nowrap">
                        <span
                          className={`px-1.5 py-0.5 rounded ${
                            cell.band === 'BUSINESS'
                              ? 'bg-[var(--accent-amber-soft)] text-accent-amber'
                              : cell.band === 'QUIET'
                                ? 'bg-[var(--accent-emerald-soft)] text-accent-emerald'
                                : 'text-[var(--text-secondary)]'
                          }`}
                        >
                          {cell.formatted.slice(0, 11)}
                        </span>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-2.5 flex flex-wrap gap-3 text-[11px] text-[var(--text-muted)]">
            <span className="text-accent-amber">■ {t(lang, 'Giờ hành chính (09–18h)', 'Business Hours (09-18h)')}</span>
            <span className="text-accent-emerald">■ {t(lang, 'Khung tĩnh bảo trì (23–09h)', 'Quiet Window (23-09h)')}</span>
          </div>
        </Panel>

        <Panel title={t(lang, 'Cấu Hình Kubernetes CronJob YAML', 'Kubernetes batch/v1 CronJob Manifest')} className="lg:col-span-4">
          <div className="space-y-3">
            <div className="grid grid-cols-1 gap-2">
              <input
                type="text"
                value={jobName}
                onChange={(e) => setJobName(e.target.value)}
                className="input-pro rounded-lg px-2.5 py-1.5 font-mono-num text-xs"
                placeholder="job-name"
              />
              <select
                value={timeZone}
                onChange={(e) => setTimeZone(e.target.value)}
                className="input-pro rounded-lg px-2.5 py-1.5 font-mono-num text-xs"
              >
                {CRON_ZONES.map((z) => (
                  <option key={z.iana} value={z.iana}>{z.iana} ({z.label})</option>
                ))}
              </select>
            </div>
            <pre className="p-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] font-mono-num text-[11px] overflow-x-auto leading-relaxed text-[var(--text-secondary)]">
              {k8sYaml}
            </pre>
          </div>
        </Panel>
      </div>
    </div>
  );
}
