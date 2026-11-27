import { useMemo, useState } from 'react';
import {
  DEFAULT_INVOICE,
  calculateInvoiceTotals,
  exportInvoiceMarkdown,
  formatMoney,
  type InvoiceCurrency,
  type InvoiceDocument,
  type InvoiceLineItem,
  type VatRate,
} from '../engines/invoice';
import { VN_BANKS, buildVietQrPayload } from '../engines/vietqr';
import { t, type Lang } from '../i18n/toolsMeta';
import { IconDownload, IconPlus, IconPrinter, IconRefresh, IconTrash } from '../components/Icons';
import {
  Panel,
  SegmentedTabs,
  ToolHeader,
  downloadTextFile,
} from '../components/UiPrimitives';
import { QrCodeSvg } from '../components/QrCodeSvg';

const STORAGE_KEY = 'tvt-tools-invoice-saved-v1';

function loadSavedInvoice(): InvoiceDocument {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_INVOICE;
    const parsed = JSON.parse(raw) as InvoiceDocument;
    if (parsed && Array.isArray(parsed.items) && parsed.invoiceNumber) {
      return parsed;
    }
    return DEFAULT_INVOICE;
  } catch {
    return DEFAULT_INVOICE;
  }
}

export function InvoiceA4Tool({ lang }: { lang: Lang }) {
  const [doc, setDoc] = useState<InvoiceDocument>(() => loadSavedInvoice());
  const [savedNotice, setSavedNotice] = useState(false);

  const totals = useMemo(() => calculateInvoiceTotals(doc), [doc]);

  const vietQrPayload = useMemo(
    () =>
      buildVietQrPayload({
        bankBin: doc.bankBin,
        accountNumber: doc.bankAccount,
        accountName: doc.bankHolder,
        amount: totals.grandTotalVnd,
        memo: `TT ${doc.invoiceNumber}`,
      }),
    [doc.bankBin, doc.bankAccount, doc.bankHolder, doc.invoiceNumber, totals.grandTotalVnd],
  );

  const bankInfo = useMemo(
    () => VN_BANKS.find((b) => b.bin === doc.bankBin) ?? VN_BANKS[0],
    [doc.bankBin],
  );

  const updateField = <K extends keyof InvoiceDocument>(key: K, value: InvoiceDocument[K]) => {
    setDoc((prev) => ({ ...prev, [key]: value }));
  };

  const updateItem = (id: string, patch: Partial<InvoiceLineItem>) => {
    setDoc((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    }));
  };

  const addItem = () => {
    const newItem: InvoiceLineItem = {
      id: `item-${Date.now()}`,
      description: t(lang, 'Hạng mục tư vấn & triển khai kỹ thuật', 'Technical Architecture & Implementation'),
      unit: 'Sprint',
      quantity: 1,
      unitPrice: doc.currency === 'VND' ? 5_000_000 : 250,
    };
    setDoc((prev) => ({ ...prev, items: [...prev.items, newItem] }));
  };

  const removeItem = (id: string) => {
    setDoc((prev) => ({
      ...prev,
      items: prev.items.length > 1 ? prev.items.filter((item) => item.id !== id) : prev.items,
    }));
  };

  const handleSaveLocal = () => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(doc));
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 1800);
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleReset = () => {
    setDoc(DEFAULT_INVOICE);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  };

  const handleExportMd = () => {
    const md = exportInvoiceMarkdown(doc, totals);
    downloadTextFile(`invoice-${doc.invoiceNumber.toLowerCase()}.md`, md, 'text/markdown;charset=utf-8');
  };

  return (
    <div>
      <ToolHeader
        code="03"
        accent="amber"
        title={t(lang, 'Hóa Đơn & Báo Giá Thương Mại A4', 'Commercial Invoice & Quote A4')}
        subtitle={t(
          lang,
          'Soạn hóa đơn / báo giá chuyên nghiệp (VNĐ hoặc USD), tự động tính chiết khấu, VAT 0/8/10%, nhúng mã VietQR đúng số tiền và xuất PDF A4 sắc nét.',
          'Interactive A4 invoice & proposal builder with VAT 0/8/10%, discounts, VND/USD FX conversion, live embedded VietQR settlement block, and 1-click PDF print.',
        )}
        actions={
          <>
            <button
              type="button"
              onClick={handleSaveLocal}
              className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium cursor-pointer"
            >
              {savedNotice ? t(lang, 'Đã lưu mẫu!', 'Saved Locally!') : t(lang, 'Lưu mẫu', 'Save Local')}
            </button>
            <button
              type="button"
              onClick={handleExportMd}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] px-3 py-1.5 text-xs font-medium cursor-pointer"
            >
              <IconDownload className="w-3.5 h-3.5" />
              Markdown
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold px-3.5 py-1.5 text-xs cursor-pointer"
            >
              <IconPrinter className="w-3.5 h-3.5" />
              {t(lang, 'In / Xuất PDF A4', 'Print / Save A4 PDF')}
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left Editor */}
        <div className="xl:col-span-5 space-y-4 no-print">
          <Panel
            title={t(lang, 'Cấu hình chứng từ & Thuế', 'Document & Tax Controls')}
            right={
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 text-xs text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <IconRefresh className="w-3.5 h-3.5" />
                Reset
              </button>
            }
          >
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                    {t(lang, 'Số chứng từ', 'Invoice #')}
                  </label>
                  <input
                    type="text"
                    value={doc.invoiceNumber}
                    onChange={(e) => updateField('invoiceNumber', e.target.value)}
                    className="input-pro w-full rounded-lg px-2.5 py-1.5 text-xs font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                    {t(lang, 'Ngày lập', 'Issue Date')}
                  </label>
                  <input
                    type="date"
                    value={doc.issueDate}
                    onChange={(e) => updateField('issueDate', e.target.value)}
                    className="input-pro w-full rounded-lg px-2 py-1.5 text-xs font-mono-num"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                    {t(lang, 'Hạn TT', 'Due Date')}
                  </label>
                  <input
                    type="date"
                    value={doc.dueDate}
                    onChange={(e) => updateField('dueDate', e.target.value)}
                    className="input-pro w-full rounded-lg px-2 py-1.5 text-xs font-mono-num"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 items-end">
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                    {t(lang, 'Tiền tệ', 'Currency')}
                  </label>
                  <SegmentedTabs<InvoiceCurrency>
                    value={doc.currency}
                    onChange={(val) => updateField('currency', val)}
                    options={[
                      { value: 'VND', label: 'VND' },
                      { value: 'USD', label: 'USD' },
                    ]}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">VAT (%)</label>
                  <SegmentedTabs<string>
                    value={String(doc.vatRate)}
                    onChange={(val) => updateField('vatRate', Number(val) as VatRate)}
                    options={[
                      { value: '0', label: '0%' },
                      { value: '8', label: '8%' },
                      { value: '10', label: '10%' },
                    ]}
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                    {t(lang, 'Chiết khấu (%)', 'Discount (%)')}
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={doc.discountPercent}
                    onChange={(e) => updateField('discountPercent', Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                    className="input-pro w-full rounded-lg px-2.5 py-1.5 text-xs font-mono-num"
                  />
                </div>
              </div>

              {doc.currency === 'USD' && (
                <div>
                  <label className="block text-[11px] text-[var(--text-secondary)] mb-1">
                    {t(lang, 'Tỷ giá quy đổi VietQR (VND / 1 USD)', 'FX Rate for VietQR (VND per USD)')}
                  </label>
                  <input
                    type="number"
                    min={1000}
                    value={doc.usdToVndRate}
                    onChange={(e) => updateField('usdToVndRate', Math.max(1000, Number(e.target.value) || 25450))}
                    className="input-pro w-full rounded-lg px-2.5 py-1.5 text-xs font-mono-num"
                  />
                </div>
              )}
            </div>
          </Panel>

          <Panel title={t(lang, 'Bên phát hành & Khách hàng', 'Issuer & Client Info')}>
            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={doc.sellerName}
                  onChange={(e) => updateField('sellerName', e.target.value)}
                  className="input-pro rounded-lg px-2.5 py-1.5"
                  placeholder="Seller Name"
                />
                <input
                  type="text"
                  value={doc.sellerTaxCode}
                  onChange={(e) => updateField('sellerTaxCode', e.target.value)}
                  className="input-pro rounded-lg px-2.5 py-1.5 font-mono-num"
                  placeholder="Seller Tax Code"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  value={doc.clientName}
                  onChange={(e) => updateField('clientName', e.target.value)}
                  className="input-pro rounded-lg px-2.5 py-1.5"
                  placeholder="Client Name"
                />
                <input
                  type="text"
                  value={doc.clientTaxCode}
                  onChange={(e) => updateField('clientTaxCode', e.target.value)}
                  className="input-pro rounded-lg px-2.5 py-1.5 font-mono-num"
                  placeholder="Client Tax Code"
                />
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 hairline-t">
                <select
                  value={doc.bankBin}
                  onChange={(e) => updateField('bankBin', e.target.value)}
                  className="input-pro rounded-lg px-2 py-1.5 font-mono-num"
                >
                  {VN_BANKS.map((b) => (
                    <option key={b.bin} value={b.bin}>
                      {b.code} ({b.bin})
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={doc.bankAccount}
                  onChange={(e) => updateField('bankAccount', e.target.value)}
                  className="input-pro rounded-lg px-2.5 py-1.5 font-mono-num"
                  placeholder="Account #"
                />
                <input
                  type="text"
                  value={doc.bankHolder}
                  onChange={(e) => updateField('bankHolder', e.target.value)}
                  className="input-pro rounded-lg px-2.5 py-1.5 uppercase"
                  placeholder="Account Holder"
                />
              </div>
            </div>
          </Panel>

          <Panel
            title={t(lang, `Hạng mục dòng hàng (${doc.items.length})`, `Line Items (${doc.items.length})`)}
            right={
              <button
                type="button"
                onClick={addItem}
                className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 text-amber-500 border border-amber-500/30 px-2.5 py-1 text-xs font-medium cursor-pointer hover:bg-amber-500/25"
              >
                <IconPlus className="w-3.5 h-3.5" />
                {t(lang, 'Thêm dòng', 'Add Line')}
              </button>
            }
          >
            <div className="space-y-2.5">
              {doc.items.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg bg-[var(--bg-elevated)]/70 border border-[var(--border-hairline)] p-2.5 space-y-2"
                >
                  <div className="flex items-start gap-2">
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) => updateItem(item.id, { description: e.target.value })}
                      className="input-pro flex-1 rounded px-2 py-1 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => removeItem(item.id)}
                      aria-label="Remove line item"
                      className="p-1.5 rounded text-[var(--text-muted)] hover:text-rose-500 cursor-pointer"
                    >
                      <IconTrash className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={item.unit}
                      onChange={(e) => updateItem(item.id, { unit: e.target.value })}
                      className="input-pro rounded px-2 py-1 text-xs"
                      placeholder="Unit"
                    />
                    <input
                      type="number"
                      min={0}
                      step={1}
                      value={item.quantity}
                      onChange={(e) => updateItem(item.id, { quantity: Math.max(0, Number(e.target.value) || 0) })}
                      className="input-pro rounded px-2 py-1 text-xs font-mono-num"
                      placeholder="Qty"
                    />
                    <input
                      type="number"
                      min={0}
                      step={doc.currency === 'VND' ? 500_000 : 50}
                      value={item.unitPrice}
                      onChange={(e) => updateItem(item.id, { unitPrice: Math.max(0, Number(e.target.value) || 0) })}
                      className="input-pro rounded px-2 py-1 text-xs font-mono-num"
                      placeholder="Price"
                    />
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>

        {/* Right Live A4 Preview */}
        <div className="xl:col-span-7">
          <div className="print-only-container rounded-2xl bg-white text-slate-900 border border-slate-200 shadow-2xl p-6 sm:p-8">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b-2 border-slate-900">
              <div>
                <div className="font-mono-num text-[11px] font-bold uppercase tracking-widest text-amber-600">
                  COMMERCIAL INVOICE / QUOTATION
                </div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-slate-950 mt-1">
                  {doc.sellerName}
                </h2>
                <div className="text-xs text-slate-600 mt-1 space-y-0.5">
                  <div>MST / Tax ID: <span className="font-mono-num">{doc.sellerTaxCode}</span></div>
                  <div>{doc.sellerAddress}</div>
                  <div>{doc.sellerContact}</div>
                </div>
              </div>
              <div className="sm:text-right font-mono-num">
                <div className="inline-block px-3 py-1 rounded bg-slate-950 text-amber-400 text-sm font-bold">
                  {doc.invoiceNumber}
                </div>
                <div className="text-xs text-slate-600 mt-2">
                  Issue: <span className="font-semibold text-slate-900">{doc.issueDate}</span>
                </div>
                <div className="text-xs text-slate-600">
                  Due: <span className="font-semibold text-slate-900">{doc.dueDate}</span>
                </div>
              </div>
            </div>

            <div className="mt-5 p-3.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
              <div className="font-mono-num text-[10px] uppercase tracking-wider text-slate-500 font-semibold">
                {t(lang, 'Khách hàng / Bill To', 'Bill To')}
              </div>
              <div className="font-display font-bold text-sm text-slate-900 mt-0.5">{doc.clientName}</div>
              <div className="text-slate-600">
                MST: <span className="font-mono-num">{doc.clientTaxCode}</span> · {doc.clientEmail}
              </div>
              <div className="text-slate-600">{doc.clientAddress}</div>
            </div>

            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b-2 border-slate-900 text-[11px] font-mono-num uppercase text-slate-600">
                    <th className="text-left py-2 pr-2">#</th>
                    <th className="text-left py-2 pr-2">{t(lang, 'Hạng mục', 'Description')}</th>
                    <th className="text-center py-2 px-2">{t(lang, 'ĐVT', 'Unit')}</th>
                    <th className="text-right py-2 px-2">{t(lang, 'SL', 'Qty')}</th>
                    <th className="text-right py-2 px-2">{t(lang, 'Đơn giá', 'Price')}</th>
                    <th className="text-right py-2 pl-2">{t(lang, 'Thành tiền', 'Total')}</th>
                  </tr>
                </thead>
                <tbody>
                  {doc.items.map((item, idx) => (
                    <tr key={item.id} className="border-b border-slate-200">
                      <td className="py-2.5 pr-2 font-mono-num text-slate-500">{idx + 1}</td>
                      <td className="py-2.5 pr-2 font-medium text-slate-900">{item.description}</td>
                      <td className="py-2.5 px-2 text-center text-slate-600">{item.unit}</td>
                      <td className="py-2.5 px-2 text-right font-mono-num">{item.quantity}</td>
                      <td className="py-2.5 px-2 text-right font-mono-num text-slate-700">
                        {formatMoney(item.unitPrice, doc.currency)}
                      </td>
                      <td className="py-2.5 pl-2 text-right font-mono-num font-semibold text-slate-950">
                        {formatMoney(item.quantity * item.unitPrice, doc.currency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-6 grid grid-cols-1 sm:grid-cols-12 gap-5 items-start pt-4 border-t border-slate-200">
              {/* Live Embedded VietQR Settlement Block */}
              <div className="sm:col-span-6 flex items-center gap-3.5 p-3 rounded-xl bg-slate-50 border border-slate-200">
                <QrCodeSvg value={vietQrPayload} size={108} className="shrink-0" />
                <div className="min-w-0 text-[11px] space-y-0.5">
                  <div className="font-mono-num text-[10px] font-bold uppercase tracking-wider text-amber-600">
                    VIETQR 24/7 SETTLEMENT
                  </div>
                  <div className="font-semibold text-slate-900 truncate">{bankInfo.shortName}</div>
                  <div className="font-mono-num font-bold text-slate-950">{doc.bankAccount}</div>
                  <div className="text-slate-600 truncate">{doc.bankHolder}</div>
                  <div className="font-mono-num text-[10px] text-slate-500">
                    Memo: TT {doc.invoiceNumber}
                  </div>
                </div>
              </div>

              {/* Financial Totals */}
              <div className="sm:col-span-6 space-y-1.5 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>{t(lang, 'Tạm tính', 'Subtotal')}</span>
                  <span className="font-mono-num">{formatMoney(totals.subtotal, doc.currency)}</span>
                </div>
                {doc.discountPercent > 0 && (
                  <div className="flex justify-between text-rose-600">
                    <span>{t(lang, `Chiết khấu (${doc.discountPercent}%)`, `Discount (${doc.discountPercent}%)`)}</span>
                    <span className="font-mono-num">-{formatMoney(totals.discountAmount, doc.currency)}</span>
                  </div>
                )}
                <div className="flex justify-between text-slate-600">
                  <span>VAT ({doc.vatRate}%)</span>
                  <span className="font-mono-num">{formatMoney(totals.vatAmount, doc.currency)}</span>
                </div>
                <div className="flex justify-between items-baseline pt-2 mt-2 border-t-2 border-slate-900 text-sm font-bold text-slate-950">
                  <span>{t(lang, 'TỔNG THANH TOÁN', 'GRAND TOTAL')}</span>
                  <span className="font-mono-num text-lg text-amber-600">
                    {formatMoney(totals.grandTotal, doc.currency)}
                  </span>
                </div>
                {doc.currency === 'USD' && (
                  <div className="flex justify-between text-[11px] text-slate-500 font-mono-num">
                    <span>VND Equivalent (@ {doc.usdToVndRate.toLocaleString('vi-VN')})</span>
                    <span>{formatMoney(totals.grandTotalVnd, 'VND')}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-5 pt-3 border-t border-slate-200 text-[11px] text-slate-500">
              {doc.notes}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
