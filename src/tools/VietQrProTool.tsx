import { useMemo, useState } from 'react';
import {
  VN_BANKS,
  buildVietQrImageUrl,
  buildVietQrPayload,
  decodeEmvTlv,
  parseBatchCsvLines,
  stripDiacriticsAscii,
  type TlvNode,
  type VietQrInput,
} from '../engines/vietqr';
import { t, type Lang } from '../i18n/toolsMeta';
import { IconCheck, IconDownload, IconPrinter, IconQr, IconRefresh } from '../components/Icons';
import {
  CopyButton,
  Panel,
  SegmentedTabs,
  StatTile,
  ToolHeader,
  downloadTextFile,
} from '../components/UiPrimitives';
import { QrCodeSvg, buildQrStandaloneSvg } from '../components/QrCodeSvg';

type VietQrTab = 'single' | 'tlv' | 'standee' | 'batch';
type QrRenderMode = 'offline' | 'live';

const QUICK_AMOUNTS = [0, 200_000, 500_000, 1_500_000, 5_000_000, 18_500_000] as const;

const DEFAULT_BATCH_CSV = [
  'OrderCode,Amount,Memo',
  'TVTORD9821,1500000,Sprint Architecture',
  'TVTORD9822,4250000,UI Audit Package',
  'TVTORD9823,890000,Consulting Session',
].join('\n');

function formatVnd(n: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(n))} ₫`;
}

function TlvRows({ nodes, depth = 0 }: { nodes: TlvNode[]; depth?: number }) {
  return (
    <>
      {nodes.map((node, idx) => (
        <div key={`${depth}-${node.tag}-${idx}`}>
          <div
            className="grid grid-cols-[72px_52px_1fr] sm:grid-cols-[84px_56px_220px_1fr] items-start gap-2 px-3 py-2 text-xs hairline-b hover:bg-[var(--bg-elevated)]/60"
            style={{ paddingLeft: `${12 + depth * 18}px` }}
          >
            <span className="font-mono-num font-semibold text-amber-500">
              {depth > 0 ? `└ ${node.tag}` : `TAG ${node.tag}`}
            </span>
            <span className="font-mono-num text-[var(--text-muted)]">
              {String(node.length).padStart(2, '0')}B
            </span>
            <span className="hidden sm:block text-[var(--text-secondary)] truncate" title={node.label}>
              {node.label}
            </span>
            <span className="font-mono-num text-[var(--text-primary)] break-all">
              {node.value}
            </span>
          </div>
          {node.children && node.children.length > 0 && (
            <TlvRows nodes={node.children} depth={depth + 1} />
          )}
        </div>
      ))}
    </>
  );
}

export function VietQrProTool({ lang }: { lang: Lang }) {
  const [tab, setTab] = useState<VietQrTab>('single');
  const [renderMode, setRenderMode] = useState<QrRenderMode>('live');
  const [liveImgError, setLiveImgError] = useState(false);

  const [bankBin, setBankBin] = useState('970407');
  const [accountNumber, setAccountNumber] = useState('19077742964012');
  const [accountName, setAccountName] = useState('TRUONG VAN TINH');
  const [amount, setAmount] = useState<number>(1_500_000);
  const [memo, setMemo] = useState('TT TVT STUDIO');
  const [serviceCode, setServiceCode] = useState<'QRIBFTTA' | 'QRIBFTTC'>('QRIBFTTA');
  const [template, setTemplate] = useState<'compact2' | 'compact' | 'qr_only' | 'print'>('compact2');

  const [customPayloadToDecode, setCustomPayloadToDecode] = useState('');
  const [standeeHeadline, setStandeeHeadline] = useState('TVT STUDIO — THANH TOAN NHANH 24/7');
  const [standeeSubline, setStandeeSubline] = useState('Quet ma bang moi ung dung Ngan hang & Vi dien tu ho tro VietQR');
  const [batchCsv, setBatchCsv] = useState(DEFAULT_BATCH_CSV);

  const selectedBank = useMemo(
    () => VN_BANKS.find((b) => b.bin === bankBin) ?? VN_BANKS[0],
    [bankBin],
  );

  const qrInput: VietQrInput = useMemo(
    () => ({
      bankBin,
      accountNumber,
      accountName,
      amount: amount > 0 ? amount : undefined,
      memo,
      serviceCode,
      template,
    }),
    [bankBin, accountNumber, accountName, amount, memo, serviceCode, template],
  );

  const emvPayload = useMemo(() => buildVietQrPayload(qrInput), [qrInput]);
  const liveImageUrl = useMemo(() => {
    setLiveImgError(false);
    return buildVietQrImageUrl(qrInput);
  }, [qrInput]);

  const activeDecoded = useMemo(
    () => decodeEmvTlv(customPayloadToDecode.trim() || emvPayload),
    [customPayloadToDecode, emvPayload],
  );

  const batchItems = useMemo(
    () => parseBatchCsvLines(batchCsv, bankBin, accountNumber, accountName),
    [batchCsv, bankBin, accountNumber, accountName],
  );

  const handleDownloadSvg = () => {
    const svg = buildQrStandaloneSvg(emvPayload, 512);
    downloadTextFile(`vietqr-${selectedBank.code.toLowerCase()}-${accountNumber}.svg`, svg, 'image/svg+xml;charset=utf-8');
  };

  const handleExportBatchCsv = () => {
    const BOM = '\uFEFF';
    const header = 'OrderCode,AmountVND,Memo,EMVCoPayload,VietQrImageUrl';
    const rows = batchItems.map(
      (item) =>
        `"${item.orderCode}",${item.amount},"${item.memo.replace(/"/g, '""')}","${item.payload}","${item.imageUrl}"`,
    );
    downloadTextFile('vietqr-batch-export.csv', BOM + [header, ...rows].join('\r\n'), 'text/csv;charset=utf-8');
  };

  return (
    <div>
      <ToolHeader
        code="01"
        accent="amber"
        title={t(lang, 'VietQR EMVCo Pro & Standee A4', 'VietQR EMVCo Pro & A4 Standee')}
        subtitle={t(
          lang,
          'Sinh chuỗi NAPAS 24/7 chuẩn EMVCo TLV + CRC16-CCITT offline, xem trước img.vietqr.io trực tiếp, in Standee A4 và tạo mã hàng loạt từ CSV.',
          'Pure offline EMVCo TLV + CRC16-CCITT-FALSE VietQR engine with live img.vietqr.io preview, TLV tag inspector, printable A4 standee, and Batch CSV.',
        )}
        actions={
          <>
            <SegmentedTabs<VietQrTab>
              value={tab}
              onChange={setTab}
              options={[
                { value: 'single', label: t(lang, 'Tạo QR & Live', 'Builder & Live') },
                { value: 'tlv', label: t(lang, 'Giải mã TLV', 'TLV Inspector') },
                { value: 'standee', label: t(lang, 'Standee A4', 'A4 Standee') },
                { value: 'batch', label: t(lang, 'Batch CSV', 'Batch CSV') },
              ]}
            />
          </>
        }
      />

      {tab === 'single' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left Configuration Panel */}
          <div className="lg:col-span-7 space-y-4">
            <Panel
              title={t(lang, 'Thông tin tài khoản thụ hưởng', 'Beneficiary Account Setup')}
              right={
                <span className="font-mono-num text-[11px] px-2 py-0.5 rounded bg-amber-500/15 text-amber-500 border border-amber-500/30">
                  NAPAS BIN {selectedBank.bin}
                </span>
              }
            >
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-2">
                    {t(lang, 'Chọn ngân hàng NAPAS (12 ngân hàng phổ biến)', 'Select NAPAS Bank')}
                  </label>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {VN_BANKS.map((bank) => {
                      const active = bank.bin === bankBin;
                      return (
                        <button
                          key={bank.bin}
                          type="button"
                          onClick={() => setBankBin(bank.bin)}
                          className={`px-2.5 py-2 rounded-lg text-left border transition-all cursor-pointer ${
                            active
                              ? 'border-amber-500 bg-amber-500/12 text-[var(--text-primary)]'
                              : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)]/60 text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono-num text-xs font-bold">{bank.code}</span>
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: bank.accent }}
                            />
                          </div>
                          <div className="text-[11px] truncate mt-0.5">{bank.shortName}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                      {t(lang, 'Số tài khoản', 'Account Number')}
                    </label>
                    <input
                      type="text"
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value)}
                      className="input-pro w-full rounded-lg px-3 py-2 text-sm font-mono-num"
                      placeholder="19077742964012"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                      {t(lang, 'Tên chủ tài khoản (không dấu)', 'Account Holder Name')}
                    </label>
                    <input
                      type="text"
                      value={accountName}
                      onChange={(e) => setAccountName(e.target.value)}
                      className="input-pro w-full rounded-lg px-3 py-2 text-sm uppercase"
                      placeholder="TRUONG VAN TINH"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                      {t(lang, 'Số tiền (VNĐ — 0 để nhập tay)', 'Amount (VND — 0 for static QR)')}
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={50000}
                      value={amount}
                      onChange={(e) => setAmount(Math.max(0, Number(e.target.value) || 0))}
                      className="input-pro w-full rounded-lg px-3 py-2 text-sm font-mono-num"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                      {t(lang, 'Nội dung chuyển khoản', 'Transfer Memo (Tag 62.08)')}
                    </label>
                    <input
                      type="text"
                      value={memo}
                      onChange={(e) => setMemo(e.target.value)}
                      maxLength={50}
                      className="input-pro w-full rounded-lg px-3 py-2 text-sm"
                      placeholder="TT DON HANG TVT"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {QUICK_AMOUNTS.map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setAmount(val)}
                      className={`px-2.5 py-1 rounded-md text-xs font-mono-num border transition-colors cursor-pointer ${
                        amount === val
                          ? 'border-amber-500/50 bg-amber-500/15 text-amber-500'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {val === 0
                        ? t(lang, 'Tĩnh (0 ₫)', 'Static (0)')
                        : val >= 1_000_000
                          ? `${val / 1_000_000}M`
                          : `${val / 1_000}K`}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 hairline-t">
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                      {t(lang, 'Mã dịch vụ NAPAS', 'NAPAS Service Code')}
                    </label>
                    <SegmentedTabs<'QRIBFTTA' | 'QRIBFTTC'>
                      value={serviceCode}
                      onChange={setServiceCode}
                      options={[
                        { value: 'QRIBFTTA', label: t(lang, 'Tài khoản (TTA)', 'Account (TTA)') },
                        { value: 'QRIBFTTC', label: t(lang, 'Số thẻ (TTC)', 'Card (TTC)') },
                      ]}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                      {t(lang, 'Template img.vietqr.io', 'VietQR.io Template')}
                    </label>
                    <SegmentedTabs<'compact2' | 'compact' | 'qr_only' | 'print'>
                      value={template}
                      onChange={setTemplate}
                      options={[
                        { value: 'compact2', label: 'Compact2' },
                        { value: 'compact', label: 'Compact' },
                        { value: 'qr_only', label: 'QR Only' },
                        { value: 'print', label: 'Print' },
                      ]}
                    />
                  </div>
                </div>
              </div>
            </Panel>

            <Panel
              title={t(lang, 'Chuỗi EMVCo TLV + CRC16-CCITT', 'Raw EMVCo TLV Payload + CRC16')}
              right={
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono-num px-2 py-0.5 rounded bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                    <IconCheck className="w-3 h-3" />
                    CRC {activeDecoded.crcExpected || emvPayload.slice(-4)}
                  </span>
                  <CopyButton
                    text={emvPayload}
                    label={t(lang, 'Sao chép', 'Copy')}
                    copiedLabel={t(lang, 'Đã chép', 'Copied')}
                  />
                </div>
              }
            >
              <div className="font-mono-num text-xs break-all p-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-primary)] leading-relaxed">
                {emvPayload}
              </div>
              <div className="grid grid-cols-3 gap-2.5 mt-3">
                <StatTile
                  label={t(lang, 'Loại QR', 'Initiation')}
                  value={amount > 0 ? 'Dynamic (12)' : 'Static (11)'}
                  tone="amber"
                />
                <StatTile
                  label={t(lang, 'Độ dài', 'Byte Length')}
                  value={`${emvPayload.length} chars`}
                />
                <StatTile
                  label={t(lang, 'Memo chuẩn ASCII', 'Normalized Memo')}
                  value={stripDiacriticsAscii(memo) || '—'}
                />
              </div>
            </Panel>
          </div>

          {/* Right Live Preview Panel */}
          <div className="lg:col-span-5 space-y-4">
            <Panel
              title={t(lang, 'Xem trước mã VietQR', 'Live VietQR Preview')}
              right={
                <SegmentedTabs<QrRenderMode>
                  value={renderMode}
                  onChange={setRenderMode}
                  options={[
                    { value: 'live', label: 'VietQR.io Live' },
                    { value: 'offline', label: t(lang, 'SVG Offline', 'Offline SVG') },
                  ]}
                />
              }
            >
              <div className="flex flex-col items-center text-center">
                {renderMode === 'live' && !liveImgError ? (
                  <div className="w-full max-w-[320px] rounded-xl overflow-hidden bg-white border border-slate-200 p-2 shadow-sm">
                    <img
                      src={liveImageUrl}
                      alt={`VietQR ${selectedBank.shortName} ${accountNumber}`}
                      className="w-full h-auto block rounded-lg"
                      onError={() => setLiveImgError(true)}
                    />
                  </div>
                ) : (
                  <div className="w-full max-w-[320px] rounded-xl bg-white text-slate-900 border border-slate-200 p-5 shadow-sm">
                    <div className="flex items-center justify-between text-xs font-semibold mb-3">
                      <span className="font-mono-num px-2 py-0.5 rounded bg-slate-900 text-amber-400">
                        VIETQR EMVCo
                      </span>
                      <span style={{ color: selectedBank.accent }}>{selectedBank.shortName}</span>
                    </div>
                    <QrCodeSvg value={emvPayload} size={220} className="mx-auto" />
                    <div className="mt-3 space-y-0.5">
                      <div className="font-display font-bold text-sm uppercase tracking-wide text-slate-900">
                        {stripDiacriticsAscii(accountName).toUpperCase()}
                      </div>
                      <div className="font-mono-num text-sm font-semibold text-slate-700">
                        {accountNumber}
                      </div>
                      {amount > 0 && (
                        <div className="font-mono-num text-base font-bold text-amber-600 pt-1">
                          {formatVnd(amount)}
                        </div>
                      )}
                      {memo.trim() && (
                        <div className="text-[11px] font-mono-num text-slate-500">
                          {stripDiacriticsAscii(memo)}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {liveImgError && renderMode === 'live' && (
                  <p className="text-xs text-amber-500 mt-2">
                    {t(
                      lang,
                      'Đang hiển thị mã EMVCo SVG nội bộ (không phụ thuộc mạng).',
                      'Displaying offline EMVCo vector QR fallback.',
                    )}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-center gap-2 mt-4 w-full">
                  <button
                    type="button"
                    onClick={handleDownloadSvg}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-xs px-3.5 py-2 transition-colors cursor-pointer"
                  >
                    <IconDownload className="w-3.5 h-3.5" />
                    {t(lang, 'Tải SVG Offline', 'Download Vector SVG')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab('standee')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] text-xs font-medium px-3.5 py-2 transition-colors cursor-pointer"
                  >
                    <IconPrinter className="w-3.5 h-3.5" />
                    {t(lang, 'Mở Standee A4', 'Open A4 Standee')}
                  </button>
                  <CopyButton
                    text={liveImageUrl}
                    label={t(lang, 'Chép URL Ảnh', 'Copy Image URL')}
                    copiedLabel={t(lang, 'Đã chép URL', 'Copied URL')}
                  />
                </div>
              </div>
            </Panel>
          </div>
        </div>
      )}

      {tab === 'tlv' && (
        <div className="space-y-4">
          <Panel
            title={t(lang, 'Dán chuỗi EMVCo QR bất kỳ để giải mã (để trống = dùng mã hiện tại)', 'Paste Any EMVCo QR Payload to Decode (blank = active payload)')}
            right={
              <button
                type="button"
                onClick={() => setCustomPayloadToDecode('')}
                className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <IconRefresh className="w-3.5 h-3.5" />
                {t(lang, 'Dùng mã đang tạo', 'Use Active Payload')}
              </button>
            }
          >
            <textarea
              rows={3}
              value={customPayloadToDecode}
              onChange={(e) => setCustomPayloadToDecode(e.target.value)}
              placeholder={emvPayload}
              className="input-pro w-full rounded-lg p-3 font-mono-num text-xs"
            />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3">
              <StatTile
                label="CRC16-CCITT"
                value={activeDecoded.crcValid ? `VALID (${activeDecoded.crcExpected})` : `INVALID`}
                sub={`Provided: ${activeDecoded.crcProvided || 'N/A'}`}
                tone={activeDecoded.crcValid ? 'emerald' : 'rose'}
              />
              <StatTile
                label={t(lang, 'Mã BIN', 'NAPAS BIN')}
                value={activeDecoded.bankBin ?? '—'}
                tone="amber"
              />
              <StatTile
                label={t(lang, 'Số tài khoản', 'Account No.')}
                value={activeDecoded.accountNumber ?? '—'}
              />
              <StatTile
                label={t(lang, 'Số tiền', 'Amount')}
                value={activeDecoded.amount ? formatVnd(activeDecoded.amount) : t(lang, 'Tĩnh', 'Static')}
              />
            </div>
          </Panel>

          <Panel title={t(lang, 'Cây giải mã EMVCo TLV (Tag · Length · Value)', 'EMVCo TLV Tag Breakdown')}>
            <div className="-mx-4 -my-4">
              <div className="grid grid-cols-[72px_52px_1fr] sm:grid-cols-[84px_56px_220px_1fr] gap-2 px-3 py-2 text-[11px] font-mono-num uppercase tracking-wider text-[var(--text-muted)] bg-[var(--bg-elevated)] hairline-b">
                <span>Tag</span>
                <span>Len</span>
                <span className="hidden sm:block">{t(lang, 'Ý nghĩa chuẩn EMVCo', 'Specification Field')}</span>
                <span>Value</span>
              </div>
              <TlvRows nodes={activeDecoded.nodes} />
            </div>
          </Panel>
        </div>
      )}

      {tab === 'standee' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-4 space-y-4 no-print">
            <Panel title={t(lang, 'Tùy chỉnh Standee Quầy Thu Ngân A4', 'A4 Counter Standee Settings')}>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    {t(lang, 'Tiêu đề thương hiệu', 'Brand Headline')}
                  </label>
                  <input
                    type="text"
                    value={standeeHeadline}
                    onChange={(e) => setStandeeHeadline(e.target.value)}
                    className="input-pro w-full rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    {t(lang, 'Hướng dẫn thanh toán', 'Customer Instruction')}
                  </label>
                  <textarea
                    rows={2}
                    value={standeeSubline}
                    onChange={(e) => setStandeeSubline(e.target.value)}
                    className="input-pro w-full rounded-lg px-3 py-2 text-sm"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold text-sm px-4 py-2.5 transition-colors cursor-pointer"
                >
                  <IconPrinter className="w-4 h-4" />
                  {t(lang, 'In / Xuất PDF Standee A4', 'Print / Save A4 Standee PDF')}
                </button>
              </div>
            </Panel>
          </div>

          <div className="lg:col-span-8">
            <div className="print-only-container mx-auto max-w-[540px] rounded-2xl bg-white text-slate-900 border-2 border-slate-200 shadow-xl overflow-hidden">
              <div className="px-8 py-6 bg-slate-950 text-white text-center border-b-4 border-amber-500">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/40 text-amber-400 font-mono-num text-xs font-semibold mb-2">
                  <IconQr className="w-3.5 h-3.5" />
                  NAPAS 24/7 · VIETQR EMVCo
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-bold tracking-tight">
                  {standeeHeadline}
                </h2>
                <p className="text-xs text-slate-300 mt-1">{standeeSubline}</p>
              </div>

              <div className="p-8 flex flex-col items-center text-center">
                <QrCodeSvg value={emvPayload} size={260} className="shadow-md border-2 border-slate-900/10" />

                <div className="mt-6 w-full rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-1.5">
                  <div className="text-xs font-semibold uppercase tracking-wider" style={{ color: selectedBank.accent }}>
                    {selectedBank.name}
                  </div>
                  <div className="font-display text-lg font-bold text-slate-900">
                    {stripDiacriticsAscii(accountName).toUpperCase()}
                  </div>
                  <div className="font-mono-num text-2xl font-bold tracking-wider text-slate-950">
                    {accountNumber}
                  </div>
                  {amount > 0 && (
                    <div className="pt-2 mt-2 border-t border-slate-200 flex items-center justify-center gap-3 text-sm">
                      <span className="text-slate-500">{t(lang, 'Số tiền:', 'Amount:')}</span>
                      <span className="font-mono-num font-bold text-amber-600 text-base">
                        {formatVnd(amount)}
                      </span>
                    </div>
                  )}
                  {memo.trim() && (
                    <div className="text-xs font-mono-num text-slate-600">
                      Memo: {stripDiacriticsAscii(memo)}
                    </div>
                  )}
                </div>

                <div className="mt-5 text-[11px] font-mono-num text-slate-400">
                  CRC16 VERIFIED · BIN {selectedBank.bin} · TVT PRO TOOLS
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'batch' && (
        <div className="space-y-4">
          <Panel
            title={t(lang, 'Danh sách đơn hàng CSV (OrderCode, Amount, Memo)', 'Batch CSV Input (OrderCode, Amount, Memo)')}
            right={
              <div className="flex items-center gap-2">
                <span className="font-mono-num text-xs text-amber-500">
                  {batchItems.length} {t(lang, 'mã QR', 'QRs parsed')}
                </span>
                <button
                  type="button"
                  onClick={handleExportBatchCsv}
                  disabled={batchItems.length === 0}
                  className="inline-flex items-center gap-1.5 rounded-md bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-slate-950 font-semibold text-xs px-3 py-1.5 cursor-pointer"
                >
                  <IconDownload className="w-3.5 h-3.5" />
                  {t(lang, 'Xuất CSV (BOM)', 'Export CSV (BOM)')}
                </button>
              </div>
            }
          >
            <textarea
              rows={5}
              value={batchCsv}
              onChange={(e) => setBatchCsv(e.target.value)}
              className="input-pro w-full rounded-lg p-3 font-mono-num text-xs"
            />
          </Panel>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {batchItems.map((item) => (
              <div
                key={`${item.orderCode}-${item.amount}`}
                className="surface-panel rounded-xl p-4 flex flex-col items-center text-center"
              >
                <div className="w-full flex items-center justify-between text-xs mb-3">
                  <span className="font-mono-num font-bold text-amber-500">{item.orderCode}</span>
                  <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                    {formatVnd(item.amount)}
                  </span>
                </div>
                <QrCodeSvg value={item.payload} size={172} />
                <div className="text-xs font-mono-num text-[var(--text-secondary)] mt-3 truncate w-full">
                  {item.memo}
                </div>
                <div className="flex items-center gap-2 mt-3 w-full justify-center">
                  <CopyButton
                    text={item.payload}
                    label="EMVCo"
                    copiedLabel={t(lang, 'Đã chép', 'Copied')}
                  />
                  <CopyButton
                    text={item.imageUrl}
                    label="URL"
                    copiedLabel={t(lang, 'Đã chép', 'Copied')}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
