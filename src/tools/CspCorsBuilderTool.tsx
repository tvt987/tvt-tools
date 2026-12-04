import { useMemo, useState } from 'react';
import {
  SECURITY_HEADER_PRESETS,
  evaluateSecurityHeaders,
  type CorsConfig,
  type CspConfig,
  type SecurityHeadersConfig,
} from '../engines/v5/cspCorsBuilderEngine';
import { t, type Lang } from '../i18n/toolsMeta';
import { CopyButton, Panel, SegmentedTabs, StatTile, ToolHeader } from '../components/UiPrimitives';

type ExportFormat = 'nginx' | 'cloudflare' | 'aspnet' | 'meta';

export function CspCorsBuilderTool({ lang }: { lang: Lang }) {
  const [csp, setCsp] = useState<CspConfig>({ ...SECURITY_HEADER_PRESETS[0].csp });
  const [cors, setCors] = useState<CorsConfig>({ ...SECURITY_HEADER_PRESETS[0].cors });
  const [headers, setHeaders] = useState<SecurityHeadersConfig>({ ...SECURITY_HEADER_PRESETS[0].headers });
  const [exportFmt, setExportFmt] = useState<ExportFormat>('nginx');

  const report = useMemo(() => evaluateSecurityHeaders(csp, cors, headers), [csp, cors, headers]);

  const applyPreset = (id: string) => {
    const p = SECURITY_HEADER_PRESETS.find((x) => x.id === id);
    if (!p) return;
    setCsp({ ...p.csp });
    setCors({ ...p.cors });
    setHeaders({ ...p.headers });
  };

  const activeSnippet =
    exportFmt === 'nginx'
      ? report.nginxSnippet
      : exportFmt === 'cloudflare'
        ? report.cloudflareHeaders
        : exportFmt === 'aspnet'
          ? report.aspnetSnippet
          : report.metaTagSnippet;

  const scoreTone = report.score >= 85 ? 'emerald' : report.score >= 60 ? 'amber' : 'rose';

  return (
    <div className="space-y-5">
      <ToolHeader
        code="20"
        accent="cyan"
        title={t(lang, 'Trình Dựng OWASP CSP, CORS & Chấm Điểm Header Bảo Mật', 'Strict OWASP CSP, CORS & Security Headers Grader (0–100)')}
        subtitle={t(
          lang,
          'Thiết kế Content-Security-Policy nghiêm ngặt, kiểm tra xung đột CORS Allow-Credentials + *, chấm điểm 0–100 (A+..F) và xuất cấu hình Nginx / Cloudflare / ASP.NET.',
          'Interactive Strict OWASP CSP & CORS policy builder with automated 0–100 security risk grading (A+..F) and ready-to-deploy Nginx, Cloudflare, and ASP.NET snippets.',
        )}
        actions={
          <CopyButton
            text={activeSnippet}
            label={t(lang, 'Chép Cấu Hình', 'Copy Config Snippet')}
            copiedLabel={t(lang, 'Đã chép', 'Copied')}
          />
        }
      />

      <div className="flex flex-wrap gap-2">
        {SECURITY_HEADER_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => applyPreset(p.id)}
            className="px-2.5 py-1.5 rounded-lg text-xs border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] cursor-pointer"
          >
            {lang === 'vi' ? p.labelVi : p.labelEn}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile label={t(lang, 'Điểm An Toàn OWASP', 'OWASP Security Score')} value={`${report.score} / 100`} sub={`Grade ${report.grade}`} tone={scoreTone} />
        <StatTile label={t(lang, 'Số Header Phát Sinh', 'Active Headers')} value={String(Object.keys(report.headersMap).length)} sub="CSP + CORS + HSTS" tone="cyan" />
        <StatTile
          label={t(lang, 'Cảnh Báo Rủi Ro', 'Audit Findings')}
          value={String(report.findings.filter((f) => f.severity !== 'PASS').length)}
          sub={report.findings[0]?.id}
          tone={report.findings.some((f) => f.severity === 'CRITICAL') ? 'rose' : 'emerald'}
        />
        <StatTile
          label="CORS Origin"
          value={cors.allowOrigin || 'Disabled'}
          sub={cors.allowCredentials ? 'Credentials: TRUE' : 'Credentials: FALSE'}
          tone={cors.allowOrigin === '*' && cors.allowCredentials ? 'rose' : 'default'}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Panel title={t(lang, 'Chỉ Thị CSP & Chính Sách CORS', 'CSP Directives & CORS Controls')} className="lg:col-span-6">
          <div className="space-y-3 text-xs">
            {(
              [
                ['default-src', 'defaultSrc'],
                ['script-src', 'scriptSrc'],
                ['style-src', 'styleSrc'],
                ['connect-src', 'connectSrc'],
                ['object-src', 'objectSrc'],
                ['frame-ancestors', 'frameAncestors'],
                ['base-uri', 'baseUri'],
                ['form-action', 'formAction'],
              ] as const
            ).map(([label, key]) => (
              <div key={key} className="grid grid-cols-12 items-center gap-2">
                <label className="col-span-4 font-mono-num text-[var(--text-secondary)]">{label}</label>
                <input
                  type="text"
                  value={csp[key]}
                  onChange={(e) => setCsp((prev) => ({ ...prev, [key]: e.target.value }))}
                  className="input-pro col-span-8 rounded-lg px-2.5 py-1.5 font-mono-num text-xs"
                />
              </div>
            ))}

            <div className="pt-2 hairline-t space-y-2.5">
              <div className="font-semibold text-[var(--text-secondary)] uppercase text-[11px]">CORS & HSTS</div>
              <div className="grid grid-cols-12 items-center gap-2">
                <label className="col-span-4 font-mono-num text-[var(--text-secondary)]">Allow-Origin</label>
                <input
                  type="text"
                  value={cors.allowOrigin}
                  onChange={(e) => setCors((prev) => ({ ...prev, allowOrigin: e.target.value }))}
                  className="input-pro col-span-8 rounded-lg px-2.5 py-1.5 font-mono-num text-xs"
                />
              </div>
              <div className="flex flex-wrap gap-4 pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cors.allowCredentials}
                    onChange={(e) => setCors((p) => ({ ...p, allowCredentials: e.target.checked }))}
                  />
                  <span>Allow-Credentials</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={headers.xContentTypeOptions}
                    onChange={(e) => setHeaders((p) => ({ ...p, xContentTypeOptions: e.target.checked }))}
                  />
                  <span>X-Content-Type-Options: nosniff</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={csp.upgradeInsecureRequests}
                    onChange={(e) => setCsp((p) => ({ ...p, upgradeInsecureRequests: e.target.checked }))}
                  />
                  <span>upgrade-insecure-requests</span>
                </label>
              </div>
            </div>
          </div>
        </Panel>

        <div className="lg:col-span-6 space-y-4">
          <Panel title={t(lang, 'Kiểm Toán Rủi Ro Tự Động', 'Automated Risk Findings')}>
            <div className="space-y-2 max-h-[260px] overflow-y-auto">
              {report.findings.map((f) => (
                <div
                  key={f.id}
                  className={`p-2.5 rounded-lg border text-xs ${
                    f.severity === 'PASS'
                      ? 'bg-[var(--accent-emerald-soft)] border-emerald-600/35 text-accent-emerald'
                      : f.severity === 'CRITICAL' || f.severity === 'HIGH'
                        ? 'bg-[var(--accent-rose-soft)] border-rose-500/30'
                        : 'bg-[var(--accent-amber-soft)] border-amber-500/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-mono-num text-[11px] font-bold">
                    <span>{f.id} · {f.severity}</span>
                    {f.penalty > 0 && <span className="text-accent-rose">-{f.penalty} pts</span>}
                  </div>
                  <div className="font-semibold text-[var(--text-primary)] mt-0.5">
                    {lang === 'vi' ? f.titleVi : f.titleEn}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                    {lang === 'vi' ? f.fixVi : f.fixEn}
                  </div>
                </div>
              ))}
            </div>
          </Panel>

          <Panel
            title={t(lang, 'Xuất Cấu Hình Triển Khai', 'Deployment Snippets')}
            right={
              <SegmentedTabs<ExportFormat>
                value={exportFmt}
                onChange={setExportFmt}
                options={[
                  { value: 'nginx', label: 'Nginx' },
                  { value: 'cloudflare', label: 'CF' },
                  { value: 'aspnet', label: '.NET' },
                  { value: 'meta', label: 'HTML' },
                ]}
              />
            }
          >
            <pre className="p-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] font-mono-num text-[11px] overflow-x-auto whitespace-pre-wrap leading-relaxed">
              {activeSnippet}
            </pre>
          </Panel>
        </div>
      </div>
    </div>
  );
}
