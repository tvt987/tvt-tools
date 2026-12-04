import { useMemo, useState } from 'react';
import {
  OPENAPI_MOCK_PRESETS,
  buildEndpointCodeSnippets,
  generateDeterministicMock,
  parseOpenApiSpec,
} from '../engines/v7/openApiMockStudioEngine';
import { t, type Lang } from '../i18n/toolsMeta';
import { IconRefresh } from '../components/Icons';
import { CopyButton, Panel, SegmentedTabs, StatTile, ToolHeader } from '../components/UiPrimitives';

type SnippetLang = 'curl' | 'fetch' | 'csharp' | 'python';

const METHOD_BADGE: Record<string, string> = {
  GET: 'bg-[var(--accent-cyan-soft)] text-accent-cyan border-cyan-600/35',
  POST: 'bg-[var(--accent-emerald-soft)] text-accent-emerald border-emerald-600/35',
  PUT: 'bg-[var(--accent-amber-soft)] text-accent-amber border-amber-600/35',
  PATCH: 'bg-[var(--accent-amber-soft)] text-accent-amber border-amber-600/35',
  DELETE: 'bg-[var(--accent-rose-soft)] text-accent-rose border-rose-500/35',
};

export function OpenApiMockStudioTool({ lang }: { lang: Lang }) {
  const [specText, setSpecText] = useState<string>(OPENAPI_MOCK_PRESETS[0].spec);
  const [selectedEndpointId, setSelectedEndpointId] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('');
  const [mockSeed, setMockSeed] = useState<number>(2026);
  const [snippetLang, setSnippetLang] = useState<SnippetLang>('curl');

  const parsed = useMemo(() => parseOpenApiSpec(specText), [specText]);

  const activeEndpoint = useMemo(() => {
    if (parsed.endpoints.length === 0) return null;
    return parsed.endpoints.find((ep) => ep.id === selectedEndpointId) ?? parsed.endpoints[0];
  }, [parsed.endpoints, selectedEndpointId]);

  const activeResponse = useMemo(() => {
    if (!activeEndpoint || activeEndpoint.responses.length === 0) return null;
    return activeEndpoint.responses.find((r) => r.status === selectedStatus) ?? activeEndpoint.responses[0];
  }, [activeEndpoint, selectedStatus]);

  const mockResponseJson = useMemo(() => {
    if (!activeResponse?.schema) return '{}';
    const data = generateDeterministicMock(activeResponse.schema, parsed.document, mockSeed);
    return JSON.stringify(data, null, 2);
  }, [activeResponse, parsed.document, mockSeed]);

  const mockRequestData = useMemo(() => {
    if (!activeEndpoint?.requestBodySchema) return null;
    return generateDeterministicMock(activeEndpoint.requestBodySchema, parsed.document, mockSeed + 7);
  }, [activeEndpoint, parsed.document, mockSeed]);

  const snippets = useMemo(() => {
    if (!activeEndpoint) return null;
    return buildEndpointCodeSnippets(activeEndpoint, parsed.serverUrl, mockRequestData);
  }, [activeEndpoint, parsed.serverUrl, mockRequestData]);

  const activeSnippetText = snippets
    ? snippetLang === 'curl'
      ? snippets.curl
      : snippetLang === 'fetch'
        ? snippets.fetchTs
        : snippetLang === 'csharp'
          ? snippets.csharpHttpClient
          : snippets.pythonHttpx
    : '';

  const applyPreset = (id: string) => {
    const p = OPENAPI_MOCK_PRESETS.find((x) => x.id === id);
    if (!p) return;
    setSpecText(p.spec);
    setSelectedEndpointId('');
    setSelectedStatus('');
  };

  return (
    <div className="space-y-5">
      <ToolHeader
        code="31"
        accent="cyan"
        title={t(lang, 'OpenAPI 3.0/3.1 Mock Studio & Trình Sinh Code Client', 'OpenAPI 3.0/3.1 Mock Studio & Instant Client Codegen')}
        subtitle={t(
          lang,
          'Dán hoặc chọn đặc tả OpenAPI 3.0/3.1 (YAML/JSON) để duyệt endpoint trực quan, kiểm định schema, sinh phản hồi JSON mock cố định theo seed và xuất mã curl / fetch / C# HttpClient / Python httpx.',
          'Paste or select OpenAPI 3.0/3.1 YAML or JSON specs for interactive endpoint exploration, schema validation, deterministic seeded JSON mock responses, and instant curl / fetch / C# HttpClient / Python httpx codegen.',
        )}
        actions={
          <button
            type="button"
            onClick={() => setMockSeed((s) => s + 13)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-600/35 bg-[var(--accent-cyan-soft)] text-accent-cyan px-3 py-1.5 text-xs font-semibold cursor-pointer"
          >
            <IconRefresh className="w-3.5 h-3.5" />
            {t(lang, `Đổi Seed Mock (#${mockSeed})`, `Rotate Seed (#${mockSeed})`)}
          </button>
        }
      />

      <div className="flex flex-wrap gap-2">
        {OPENAPI_MOCK_PRESETS.map((p) => (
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
        <StatTile
          label={t(lang, 'Điểm Kiểm Định Spec', 'Schema Score')}
          value={parsed.valid ? `${parsed.validationScore}/100` : 'ERR'}
          sub={parsed.openApiVersion ? `OpenAPI ${parsed.openApiVersion} · ${parsed.format.toUpperCase()}` : 'Syntax error'}
          tone={parsed.validationScore >= 85 ? 'emerald' : parsed.validationScore >= 60 ? 'amber' : 'rose'}
        />
        <StatTile
          label={t(lang, 'Số Endpoint', 'Endpoints')}
          value={String(parsed.endpoints.length)}
          sub={parsed.title}
          tone="cyan"
        />
        <StatTile
          label={t(lang, 'Schema Thành Phần', 'Component Schemas')}
          value={String(parsed.schemaNames.length)}
          sub={`v${parsed.apiVersion}`}
          tone="amber"
        />
        <StatTile
          label="Base Server"
          value={parsed.serverUrl.replace(/^https?:\/\//, '')}
          sub={activeEndpoint ? `${activeEndpoint.method} ${activeEndpoint.path}` : 'No endpoint'}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 space-y-4">
          <Panel title={t(lang, 'Đặc Tả OpenAPI 3.0 / 3.1 (YAML hoặc JSON)', 'OpenAPI 3.0 / 3.1 Specification (YAML or JSON)')}>
            <textarea
              rows={15}
              value={specText}
              onChange={(e) => setSpecText(e.target.value)}
              spellCheck={false}
              aria-label="OpenAPI YAML or JSON specification"
              className="input-pro w-full rounded-lg p-3 font-mono-num text-[11px] leading-relaxed"
            />
            {parsed.parseError && (
              <div className="mt-2 p-2.5 rounded-lg bg-[var(--accent-rose-soft)] border border-rose-500/30 text-xs text-accent-rose font-mono-num">
                {parsed.parseError}
              </div>
            )}
          </Panel>

          <Panel title={t(lang, 'Báo Cáo Kiểm Định Schema', 'Schema Validator Findings')}>
            <div className="space-y-2 max-h-[210px] overflow-y-auto">
              {parsed.findings.map((f) => (
                <div
                  key={f.id}
                  className={`p-2.5 rounded-lg border text-xs ${
                    f.severity === 'PASS'
                      ? 'bg-[var(--accent-emerald-soft)] border-emerald-600/30'
                      : f.severity === 'ERROR'
                        ? 'bg-[var(--accent-rose-soft)] border-rose-500/30'
                        : 'bg-[var(--accent-amber-soft)] border-amber-500/30'
                  }`}
                >
                  <div className="font-mono-num text-[10px] font-bold text-[var(--text-muted)]">
                    {f.id} · {f.severity}
                  </div>
                  <div className="font-semibold text-[var(--text-primary)] mt-0.5">
                    {lang === 'vi' ? f.titleVi : f.titleEn}
                  </div>
                  <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                    {lang === 'vi' ? f.detailVi : f.detailEn}
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <Panel title={t(lang, 'Trình Duyệt Endpoint Tương Tác', 'Interactive Endpoint Explorer')}>
            <div className="space-y-1.5 max-h-[200px] overflow-y-auto">
              {parsed.endpoints.map((ep) => {
                const selected = activeEndpoint?.id === ep.id;
                return (
                  <button
                    key={ep.id}
                    type="button"
                    onClick={() => {
                      setSelectedEndpointId(ep.id);
                      setSelectedStatus(ep.responses[0]?.status ?? '');
                    }}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-cyan-500/50 bg-[var(--accent-cyan-soft)]'
                        : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]/60 hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`font-mono-num text-[10px] font-bold px-2 py-0.5 rounded border shrink-0 ${METHOD_BADGE[ep.method] ?? ''}`}>
                        {ep.method}
                      </span>
                      <span className="font-mono-num text-xs font-semibold text-[var(--text-primary)] truncate">
                        {ep.path}
                      </span>
                    </div>
                    <span className="text-[11px] text-[var(--text-muted)] truncate max-w-[200px]">
                      {ep.summary}
                    </span>
                  </button>
                );
              })}
            </div>

            {activeEndpoint && activeEndpoint.parameters.length > 0 && (
              <div className="mt-3 pt-3 hairline-t">
                <div className="font-mono-num text-[10px] font-bold uppercase text-[var(--text-muted)] mb-1.5">
                  {t(lang, 'Tham Số Đầu Vào', 'Endpoint Parameters')}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeEndpoint.parameters.map((param) => (
                    <span
                      key={`${param.in}-${param.name}`}
                      className="font-mono-num text-[11px] px-2 py-1 rounded bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)]"
                    >
                      {param.in}:{param.name} ({param.type}{param.required ? ', req' : ''})
                    </span>
                  ))}
                </div>
              </div>
            )}
          </Panel>

          <Panel
            title={t(lang, 'Phản Hồi Mock JSON Quyết Định (Seeded)', 'Deterministic Mock JSON Response')}
            right={
              <div className="flex flex-wrap items-center gap-2">
                {activeEndpoint && activeEndpoint.responses.length > 0 && (
                  <div className="inline-flex rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-0.5">
                    {activeEndpoint.responses.map((r) => (
                      <button
                        key={r.status}
                        type="button"
                        onClick={() => setSelectedStatus(r.status)}
                        className={`px-2 py-0.5 rounded font-mono-num text-[10px] font-bold cursor-pointer ${
                          activeResponse?.status === r.status
                            ? 'bg-[var(--accent-cyan-soft)] text-accent-cyan'
                            : 'text-[var(--text-muted)]'
                        }`}
                      >
                        HTTP {r.status}
                      </button>
                    ))}
                  </div>
                )}
                <CopyButton text={mockResponseJson} label="Copy JSON" copiedLabel="OK" className="py-1 px-2 text-[11px]" />
              </div>
            }
          >
            <pre className="p-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] font-mono-num text-[11px] overflow-x-auto max-h-[230px] leading-relaxed">
              {mockResponseJson}
            </pre>
          </Panel>

          <Panel
            title={t(lang, 'Sinh Mã Gọi API Tức Thì', 'Instant Client Code Snippets')}
            right={
              <div className="flex flex-wrap items-center gap-2">
                <SegmentedTabs<SnippetLang>
                  value={snippetLang}
                  onChange={setSnippetLang}
                  options={[
                    { value: 'curl', label: 'curl' },
                    { value: 'fetch', label: 'fetch' },
                    { value: 'csharp', label: 'C# HttpClient' },
                    { value: 'python', label: 'Python httpx' },
                  ]}
                />
                <CopyButton text={activeSnippetText} label="Copy" copiedLabel="OK" className="py-1 px-2 text-[11px]" />
              </div>
            }
          >
            <pre className="p-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] font-mono-num text-[11px] overflow-x-auto whitespace-pre-wrap leading-relaxed">
              {activeSnippetText}
            </pre>
          </Panel>
        </div>
      </div>
    </div>
  );
}
