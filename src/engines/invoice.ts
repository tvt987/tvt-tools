export type InvoiceCurrency = 'VND' | 'USD';
export type VatRate = 0 | 8 | 10;

export interface InvoiceLineItem {
  id: string;
  description: string;
  unit: string;
  quantity: number;
  unitPrice: number;
}

export interface InvoiceDocument {
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  currency: InvoiceCurrency;
  usdToVndRate: number;
  vatRate: VatRate;
  discountPercent: number;
  sellerName: string;
  sellerTaxCode: string;
  sellerAddress: string;
  sellerContact: string;
  clientName: string;
  clientTaxCode: string;
  clientAddress: string;
  clientEmail: string;
  bankBin: string;
  bankAccount: string;
  bankHolder: string;
  notes: string;
  items: InvoiceLineItem[];
}

export interface InvoiceTotals {
  subtotal: number;
  discountAmount: number;
  taxableAmount: number;
  vatAmount: number;
  grandTotal: number;
  grandTotalVnd: number;
}

export function calculateInvoiceTotals(doc: InvoiceDocument): InvoiceTotals {
  const subtotal = doc.items.reduce((acc, item) => {
    const qty = Number.isFinite(item.quantity) ? Math.max(0, item.quantity) : 0;
    const price = Number.isFinite(item.unitPrice) ? Math.max(0, item.unitPrice) : 0;
    return acc + qty * price;
  }, 0);

  const clampedDiscount = Math.min(100, Math.max(0, doc.discountPercent || 0));
  const discountAmount = (subtotal * clampedDiscount) / 100;
  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const vatAmount = (taxableAmount * doc.vatRate) / 100;
  const grandTotal = taxableAmount + vatAmount;
  const grandTotalVnd =
    doc.currency === 'VND'
      ? Math.round(grandTotal)
      : Math.round(grandTotal * Math.max(1, doc.usdToVndRate || 25_400));

  return {
    subtotal,
    discountAmount,
    taxableAmount,
    vatAmount,
    grandTotal,
    grandTotalVnd,
  };
}

export function formatMoney(amount: number, currency: InvoiceCurrency): string {
  if (currency === 'USD') {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  }
  return `${new Intl.NumberFormat('vi-VN').format(Math.round(amount))} ₫`;
}

export function exportInvoiceMarkdown(doc: InvoiceDocument, totals: InvoiceTotals): string {
  const BOM = '\uFEFF';
  const lines: string[] = [
    `# COMMERCIAL INVOICE — ${doc.invoiceNumber}`,
    '',
    `- **Issue Date:** ${doc.issueDate}`,
    `- **Due Date:** ${doc.dueDate}`,
    `- **Currency:** ${doc.currency}`,
    '',
    `## From`,
    `**${doc.sellerName}** (MST: ${doc.sellerTaxCode})  `,
    `${doc.sellerAddress}  `,
    `${doc.sellerContact}`,
    '',
    `## Bill To`,
    `**${doc.clientName}** (MST: ${doc.clientTaxCode})  `,
    `${doc.clientAddress}  `,
    `${doc.clientEmail}`,
    '',
    `## Line Items`,
    '| # | Description | Unit | Qty | Unit Price | Line Total |',
    '|---|---|---|---:|---:|---:|',
  ];

  doc.items.forEach((item, idx) => {
    const lineTotal = item.quantity * item.unitPrice;
    lines.push(
      `| ${idx + 1} | ${item.description.replace(/\|/g, '/')} | ${item.unit} | ${item.quantity} | ${formatMoney(item.unitPrice, doc.currency)} | ${formatMoney(lineTotal, doc.currency)} |`,
    );
  });

  lines.push(
    '',
    '## Summary',
    `- **Subtotal:** ${formatMoney(totals.subtotal, doc.currency)}`,
    `- **Discount (${doc.discountPercent}%):** -${formatMoney(totals.discountAmount, doc.currency)}`,
    `- **Taxable Base:** ${formatMoney(totals.taxableAmount, doc.currency)}`,
    `- **VAT (${doc.vatRate}%):** ${formatMoney(totals.vatAmount, doc.currency)}`,
    `- **Grand Total:** **${formatMoney(totals.grandTotal, doc.currency)}**`,
  );

  if (doc.currency === 'USD') {
    lines.push(`- **VND Equivalent (@ ${doc.usdToVndRate.toLocaleString('vi-VN')}):** ${formatMoney(totals.grandTotalVnd, 'VND')}`);
  }

  lines.push(
    '',
    '## Bank Transfer Details (VietQR)',
    `- **NAPAS BIN:** ${doc.bankBin}`,
    `- **Account Number:** ${doc.bankAccount}`,
    `- **Account Holder:** ${doc.bankHolder}`,
    `- **Transfer Memo:** TT ${doc.invoiceNumber}`,
    '',
    `> ${doc.notes}`,
  );

  return BOM + lines.join('\n');
}

export const DEFAULT_INVOICE: InvoiceDocument = {
  invoiceNumber: 'TVT-2026-0412',
  issueDate: '2026-11-26',
  dueDate: '2026-12-10',
  currency: 'VND',
  usdToVndRate: 25450,
  vatRate: 8,
  discountPercent: 0,
  sellerName: 'TVT STUDIO — SOFTWARE ARCHITECTURE',
  sellerTaxCode: '0318924610',
  sellerAddress: 'District 1, Ho Chi Minh City, Vietnam',
  sellerContact: 'tinhkun102@gmail.com | +84 931 467 024',
  clientName: 'SAIGON RETAIL DIGITAL JSC',
  clientTaxCode: '0316549821',
  clientAddress: '128 Nguyen Hue Blvd, District 1, Ho Chi Minh City',
  clientEmail: 'finance@saigonretail.vn',
  bankBin: '970407',
  bankAccount: '19077742964012',
  bankHolder: 'TRUONG VAN TINH',
  notes: 'Payment due within 14 calendar days. Scan VietQR code for instant zero-fee NAPAS 24/7 settlement.',
  items: [
    {
      id: 'item-1',
      description: 'High-Concurrency .NET 8 Promotion Engine & Redis Lock Architecture',
      unit: 'Sprint',
      quantity: 2,
      unitPrice: 18_500_000,
    },
    {
      id: 'item-2',
      description: 'React 19 + TypeScript Operational Telemetry Dashboard',
      unit: 'Module',
      quantity: 1,
      unitPrice: 12_000_000,
    },
    {
      id: 'item-3',
      description: 'Load Testing (5,000 RPS k6 Suite) & Production Handover Runbook',
      unit: 'Package',
      quantity: 1,
      unitPrice: 6_500_000,
    },
  ],
};
