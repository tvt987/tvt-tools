import { useMemo, useState } from 'react';
import {
  SAMPLE_JSON_PAYLOAD,
  evaluateJsonPath,
  formatJson,
  generateSchemaForTarget,
  minifyJson,
  type SchemaTarget,
} from '../engines/schemaForge';
import { t, type Lang } from '../i18n/toolsMeta';
import { IconDownload, IconRefresh } from '../components/Icons';
import {
  CopyButton,
  Panel,
  SegmentedTabs,
  ToolHeader,
  downloadTextFile,
} from '../components/UiPrimitives';

type RightMode = SchemaTarget | 'jsonpath';

const JSONPATH_QUICK_QUERIES = [
  '$.items[*].sku',
  '$.items[?(@.unitPrice > 4000000)]',
  '$..email',
  '$.customer.*',
] as const;

export function SchemaForgeTool({ lang }: { lang: Lang }) {
  const [jsonInput, setJsonInput] = useState(SAMPLE_JSON_PAYLOAD);
  const [rootName, setRootName] = useState('OrderPayload');
  const [mode, setMode] = useState<RightMode>('csharp');
  const [jsonPathExpr, setJsonPathExpr] = useState('$.items[?(@.unitPrice > 4000000)]');

  const generated = useMemo(() => {
    if (mode === 'jsonpath') return { code: '', error: null };
    return generateSchemaForTarget(jsonInput, mode, rootName || 'RootPayload');
  }, [jsonInput, mode, rootName]);

  const jsonPathResult = useMemo(() => {
    try {
      const parsed: unknown = JSON.parse(jsonInput);
      return evaluateJsonPath(parsed, jsonPathExpr);
    } catch (err) {
      return {
        matches: [],
        error: err instanceof Error ? err.message : 'Invalid JSON',
      };
    }
  }, [jsonInput, jsonPathExpr]);

  const jsonStatus = useMemo(() => {
    try {
      JSON.parse(jsonInput);
      return { valid: true, error: null };
    } catch (err) {
      return { valid: false, error: err instanceof Error ? err.message : 'Invalid JSON' };
    }
  }, [jsonInput]);

  const handleFormat = () => {
    const res = formatJson(jsonInput, 2);
    if (!res.error) setJsonInput(res.output);
  };

  const handleMinify = () => {
    const res = minifyJson(jsonInput);
    if (!res.error) setJsonInput(res.output);
  };

  const handleDownloadCode = () => {
    if (mode === 'jsonpath' || !generated.code) return;
    const extMap: Record<SchemaTarget, string> = {
      typescript: 'ts',
      csharp: 'cs',
      pydantic: 'py',
      zod: 'zod.ts',
    };
    downloadTextFile(`${(rootName || 'RootPayload').toLowerCase()}.${extMap[mode]}`, generated.code);
  };

  const outputText =
    mode === 'jsonpath'
      ? JSON.stringify(jsonPathResult.matches, null, 2)
      : generated.code;

  return (
    <div>
      <ToolHeader
        code="07"
        accent="cyan"
        title={t(lang, 'Schema Forge (TS / C# .NET 10 / Pydantic / Zod)', 'Schema Forge & JSONPath Studio')}
        subtitle={t(
          lang,
          'Suy luận kiểu đệ quy từ JSON lồng nhau thành TypeScript Interface, C# .NET 10 sealed record, Python Pydantic v2 BaseModel, Zod schema và truy vấn JSONPath.',
          'Recursive JSON type inference engine generating TypeScript interfaces, C# .NET 10 sealed records, Pydantic v2 models, Zod validators, and live JSONPath evaluation.',
        )}
        actions={
          <SegmentedTabs<RightMode>
            value={mode}
            onChange={setMode}
            options={[
              { value: 'typescript', label: 'TypeScript' },
              { value: 'csharp', label: 'C# .NET 10' },
              { value: 'pydantic', label: 'Pydantic v2' },
              { value: 'zod', label: 'Zod' },
              { value: 'jsonpath', label: 'JSONPath' },
            ]}
          />
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left JSON Input */}
        <div className="lg:col-span-6 space-y-4">
          <Panel
            title={t(lang, 'JSON Đầu Vào', 'Source JSON Payload')}
            right={
              <div className="flex items-center gap-1.5">
                <span
                  className={`font-mono-num text-[10px] px-2 py-0.5 rounded border ${
                    jsonStatus.valid
                      ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
                      : 'bg-rose-500/15 text-rose-500 border-rose-500/30'
                  }`}
                >
                  {jsonStatus.valid ? 'VALID JSON' : 'SYNTAX ERROR'}
                </span>
                <button
                  type="button"
                  onClick={handleFormat}
                  className="px-2 py-1 rounded text-xs border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] cursor-pointer"
                >
                  Format
                </button>
                <button
                  type="button"
                  onClick={handleMinify}
                  className="px-2 py-1 rounded text-xs border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] cursor-pointer"
                >
                  Minify
                </button>
                <button
                  type="button"
                  onClick={() => setJsonInput(SAMPLE_JSON_PAYLOAD)}
                  aria-label="Reset sample JSON"
                  className="p-1.5 rounded border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] cursor-pointer"
                >
                  <IconRefresh className="w-3.5 h-3.5" />
                </button>
              </div>
            }
          >
            <div className="mb-3 flex items-center gap-2">
              <label className="text-xs text-[var(--text-secondary)] shrink-0">
                {t(lang, 'Tên Root Type:', 'Root Type Name:')}
              </label>
              <input
                type="text"
                value={rootName}
                onChange={(e) => setRootName(e.target.value)}
                className="input-pro rounded-lg px-2.5 py-1 text-xs font-mono-num w-48"
              />
            </div>

            <textarea
              rows={18}
              value={jsonInput}
              onChange={(e) => setJsonInput(e.target.value)}
              spellCheck={false}
              className="input-pro w-full rounded-lg p-3 font-mono-num text-xs leading-relaxed"
            />
            {jsonStatus.error && (
              <div className="mt-2 text-xs font-mono-num text-rose-500">{jsonStatus.error}</div>
            )}
          </Panel>
        </div>

        {/* Right Codegen / JSONPath Output */}
        <div className="lg:col-span-6 space-y-4">
          <Panel
            title={
              mode === 'jsonpath'
                ? t(lang, `Kết quả JSONPath (${jsonPathResult.matches.length} khớp)`, `JSONPath Matches (${jsonPathResult.matches.length})`)
                : t(lang, `Mã nguồn sinh tự động (${mode.toUpperCase()})`, `Generated Contract (${mode.toUpperCase()})`)
            }
            right={
              <div className="flex items-center gap-1.5">
                <CopyButton
                  text={outputText}
                  label={t(lang, 'Chép mã', 'Copy')}
                  copiedLabel={t(lang, 'Đã chép', 'Copied')}
                />
                {mode !== 'jsonpath' && (
                  <button
                    type="button"
                    onClick={handleDownloadCode}
                    disabled={!generated.code}
                    className="inline-flex items-center gap-1 rounded-md bg-cyan-500 hover:bg-cyan-400 disabled:opacity-40 text-slate-950 font-semibold px-2.5 py-1.5 text-xs cursor-pointer"
                  >
                    <IconDownload className="w-3.5 h-3.5" />
                    {t(lang, 'Tải file', 'Download')}
                  </button>
                )}
              </div>
            }
          >
            {mode === 'jsonpath' && (
              <div className="mb-3 space-y-2">
                <input
                  type="text"
                  value={jsonPathExpr}
                  onChange={(e) => setJsonPathExpr(e.target.value)}
                  className="input-pro w-full rounded-lg px-3 py-2 text-xs font-mono-num"
                  placeholder="$.items[*].sku"
                />
                <div className="flex flex-wrap gap-1.5">
                  {JSONPATH_QUICK_QUERIES.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setJsonPathExpr(q)}
                      className="px-2 py-1 rounded text-[11px] font-mono-num border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-cyan-500/50 text-[var(--text-secondary)] cursor-pointer"
                    >
                      {q}
                    </button>
                  ))}
                </div>
                {jsonPathResult.error && (
                  <div className="text-xs font-mono-num text-rose-500">{jsonPathResult.error}</div>
                )}
              </div>
            )}

            <pre className="rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] p-3.5 font-mono-num text-xs leading-relaxed overflow-x-auto max-h-[460px] text-[var(--text-primary)]">
              <code>{generated.error ? `// ${generated.error}` : outputText}</code>
            </pre>
          </Panel>
        </div>
      </div>
    </div>
  );
}
