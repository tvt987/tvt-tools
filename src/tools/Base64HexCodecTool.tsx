import { useMemo, useState } from 'react';
import {
  inspectBinaryPayload,
  inspectVarintNumber,
  type CodecInputMode,
} from '../engines/v5/base64HexCodecEngine';
import { t, type Lang } from '../i18n/toolsMeta';
import { CopyButton, Panel, SegmentedTabs, StatTile, ToolHeader } from '../components/UiPrimitives';

export function Base64HexCodecTool({ lang }: { lang: Lang }) {
  const [mode, setMode] = useState<CodecInputMode>('utf8');
  const [input, setInput] = useState('TVT Studio 2026 — High-Concurrency .NET 10');
  const [varintNum, setVarintNum] = useState('150');

  const res = useMemo(() => inspectBinaryPayload(input, mode), [input, mode]);
  const varint = useMemo(() => inspectVarintNumber(varintNum), [varintNum]);

  const hexDumpText = useMemo(
    () => res.hexDumpRows.map((r) => `${r.offsetHex}  ${r.hexLeft}  ${r.hexRight}  |${r.ascii}|`).join('\n'),
    [res.hexDumpRows],
  );

  return (
    <div className="space-y-5">
      <ToolHeader
        code="19"
        accent="cyan"
        title={t(lang, 'Hex-Dump Nhị Phân, Base64URL, Protobuf Varint & CRC32', 'Binary Hex-Dump, Base64URL, Protobuf Varint & CRC32 Inspector')}
        subtitle={t(
          lang,
          'Phân tích tầng byte UTF-8, chuyển đổi Hex/Base64/Base64URL, kiểm chứng checksum CRC32 (IEEE) & CRC32C (Castagnoli) và giải mã trường dây Protobuf LEB128/ZigZag.',
          'Canonical 16-byte Hex-Dump viewer, UTF-8/Hex/Base64URL codec, IEEE CRC32 & Castagnoli CRC32C checksums, plus Protobuf LEB128/ZigZag varint & wire inspector.',
        )}
        actions={
          <CopyButton
            text={hexDumpText}
            label={t(lang, 'Chép Hex-Dump', 'Copy Hex-Dump')}
            copiedLabel={t(lang, 'Đã chép', 'Copied')}
          />
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs<CodecInputMode>
          value={mode}
          onChange={setMode}
          options={[
            { value: 'utf8', label: 'UTF-8 Text' },
            { value: 'hex', label: 'Hex Bytes' },
            { value: 'base64', label: 'Base64' },
            { value: 'base64url', label: 'Base64URL' },
          ]}
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setMode('utf8');
              setInput('123456789');
            }}
            className="px-2.5 py-1.5 rounded-lg text-xs border border-[var(--border-hairline)] bg-[var(--bg-elevated)] cursor-pointer"
          >
            CRC32 Vector ("123456789")
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('hex');
              setInput('08 96 01 12 07 74 65 73 74 69 6e 67');
            }}
            className="px-2.5 py-1.5 rounded-lg text-xs border border-[var(--border-hairline)] bg-[var(--bg-elevated)] cursor-pointer"
          >
            Protobuf Wire Sample
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile label={t(lang, 'Kích Thước Byte', 'Payload Bytes')} value={`${res.byteLength} B`} sub={`${res.byteLength * 8} bits`} tone="cyan" />
        <StatTile label="CRC32 (IEEE 802.3)" value={`0x${res.crc32Hex}`} sub="Poly 0xEDB88320" tone="emerald" />
        <StatTile label="CRC32C (Castagnoli)" value={`0x${res.crc32cHex}`} sub="Poly 0x82F63B78 (gRPC/NVMe)" tone="amber" />
        <StatTile label="UTF-8 Codepoints" value={String(res.codepoints.length)} sub={res.valid ? 'Decoded cleanly' : 'Decode error'} tone={res.valid ? 'default' : 'rose'} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Panel title={t(lang, 'Dữ Liệu Đầu Vào & Chuyển Đổi', 'Input Buffer & Encoded Formats')} className="lg:col-span-6">
          <div className="space-y-3">
            <textarea
              rows={4}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="input-pro w-full rounded-lg p-3 font-mono-num text-xs"
            />
            {!res.valid && res.error && (
              <div className="p-2.5 rounded-lg bg-[var(--accent-rose-soft)] text-accent-rose text-xs">{res.error}</div>
            )}
            <div className="space-y-2 text-xs font-mono-num">
              {[
                ['UTF-8', res.utf8Text],
                ['Base64', res.base64],
                ['Base64URL (JWT-safe)', res.base64Url],
                ['Hex (Spaced)', res.hexSpaced],
              ].map(([lbl, val]) => (
                <div key={lbl} className="surface-elevated rounded-lg p-2.5">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-[10px] uppercase text-[var(--text-muted)]">{lbl}</span>
                    <CopyButton text={val} label="Copy" copiedLabel="OK" className="py-0.5 px-2 text-[10px]" />
                  </div>
                  <div className="break-all text-[11px] text-[var(--text-primary)]">{val || '(empty)'}</div>
                </div>
              ))}
            </div>
          </div>
        </Panel>

        <Panel title={t(lang, 'Bảng Hex-Dump 16-Byte & Protobuf Wire', 'Canonical 16-Byte Hex-Dump & Protobuf Inspector')} className="lg:col-span-6">
          <div className="space-y-4">
            <pre className="p-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] font-mono-num text-[11px] overflow-x-auto leading-relaxed min-h-[120px]">
              {hexDumpText || '(0 bytes)'}
            </pre>

            {res.protobufFields.length > 0 && (
              <div className="p-3 rounded-lg bg-[var(--accent-cyan-soft)] border border-cyan-600/30 space-y-1.5">
                <div className="text-[11px] font-mono-num font-bold text-accent-cyan uppercase">
                  {t(lang, 'Phát hiện trường dây Protobuf hợp lệ', 'Valid Protobuf Wire Fields Detected')}
                </div>
                {res.protobufFields.map((f, idx) => (
                  <div key={idx} className="font-mono-num text-xs flex justify-between gap-2">
                    <span>Field #{f.fieldNumber} ({f.wireTypeName})</span>
                    <span className="text-[var(--text-primary)] font-semibold">{f.rawValue}</span>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-2 hairline-t space-y-2.5">
              <div className="text-xs font-semibold text-[var(--text-secondary)]">
                {t(lang, 'Bộ Mã Hóa Protobuf Varint (LEB128) & ZigZag', 'Protobuf Varint (LEB128) & ZigZag Encoder')}
              </div>
              <input
                type="text"
                value={varintNum}
                onChange={(e) => setVarintNum(e.target.value)}
                className="input-pro w-full rounded-lg px-3 py-1.5 font-mono-num text-xs"
                placeholder="150 or -42"
              />
              {varint.valid ? (
                <div className="grid grid-cols-2 gap-2 font-mono-num text-xs">
                  <div className="surface-elevated rounded-lg p-2.5">
                    <div className="text-[10px] text-[var(--text-muted)]">UINT64 VARINT HEX</div>
                    <div className="text-accent-cyan font-bold mt-0.5">{varint.varintHex}</div>
                  </div>
                  <div className="surface-elevated rounded-lg p-2.5">
                    <div className="text-[10px] text-[var(--text-muted)]">SINT64 ZIGZAG HEX</div>
                    <div className="text-accent-amber font-bold mt-0.5">{varint.zigzagVarintHex}</div>
                  </div>
                </div>
              ) : (
                <div className="text-xs text-accent-rose">{varint.error}</div>
              )}
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
