import { useMemo, useState } from 'react';
import {
  CIDR_PRESETS,
  detectCidrOverlaps,
  parseIpv4Cidr,
  parseIpv6Cidr,
  splitCidrVlsm,
  type VlsmRequirement,
} from '../engines/v5/cidrSubnetEngine';
import { t, type Lang } from '../i18n/toolsMeta';
import { IconPlus, IconTrash } from '../components/Icons';
import { CopyButton, Panel, SegmentedTabs, StatTile, ToolHeader } from '../components/UiPrimitives';

type CidrTab = 'vlsm' | 'overlap' | 'ipv6';

const BAR_COLORS = ['#06b6d4', '#f59e0b', '#10b981', '#8b5cf6', '#ec4899', '#3b82f6'];

export function CidrSubnetVizTool({ lang }: { lang: Lang }) {
  const [tab, setTab] = useState<CidrTab>('vlsm');
  const [parentCidr, setParentCidr] = useState(CIDR_PRESETS[0].parentCidr);
  const [requirements, setRequirements] = useState<VlsmRequirement[]>(CIDR_PRESETS[0].requirements);
  const [overlapInput, setOverlapInput] = useState(CIDR_PRESETS[0].overlapSample);
  const [ipv6Input, setIpv6Input] = useState(CIDR_PRESETS[0].ipv6Sample);

  const ipv4Info = useMemo(() => parseIpv4Cidr(parentCidr), [parentCidr]);
  const vlsm = useMemo(() => splitCidrVlsm(parentCidr, requirements), [parentCidr, requirements]);
  const overlapReport = useMemo(() => detectCidrOverlaps(overlapInput), [overlapInput]);
  const ipv6Info = useMemo(() => parseIpv6Cidr(ipv6Input), [ipv6Input]);

  const applyPreset = (presetId: string) => {
    const p = CIDR_PRESETS.find((item) => item.id === presetId);
    if (!p) return;
    setParentCidr(p.parentCidr);
    setRequirements(p.requirements.map((r) => ({ ...r })));
    setOverlapInput(p.overlapSample);
    setIpv6Input(p.ipv6Sample);
  };

  const addRequirement = () => {
    setRequirements((prev) => [
      ...prev,
      { id: `sub-${Date.now()}`, name: `Subnet ${prev.length + 1}`, hostsNeeded: 60 },
    ]);
  };

  const vlsmSummaryText = useMemo(() => {
    if (!vlsm.parent) return '';
    return [
      `Parent CIDR: ${vlsm.parent.normalized} (${vlsm.parent.totalAddresses.toLocaleString('en-US')} IPs)`,
      ...vlsm.allocations.map(
        (a) => `${a.name}: ${a.cidr} | ${a.firstUsable} - ${a.lastUsable} (${a.hostsNeeded}/${a.usableHosts} hosts, ${a.utilizationPct}%)`,
      ),
    ].join('\n');
  }, [vlsm]);

  return (
    <div className="space-y-5">
      <ToolHeader
        code="16"
        accent="cyan"
        title={t(lang, 'Quy Hoạch Subnet CIDR, Chia VLSM & Phát Hiện Trùng', 'IPv4/IPv6 CIDR Subnet Planner & VLSM Splitter')}
        subtitle={t(
          lang,
          'Tính toán bitmask IPv4 32-bit & IPv6 128-bit chính xác, chia subnet VLSM tự động không trùng lặp và quét chồng lấn dải mạng VPC.',
          'Exact 32-bit IPv4 & 128-bit IPv6 bitwise planner, automated non-overlapping VLSM allocator, and VPC CIDR overlap detector.',
        )}
        actions={
          <CopyButton
            text={vlsmSummaryText || ipv6Info.compressed}
            label={t(lang, 'Chép bảng quy hoạch', 'Copy Allocation Plan')}
            copiedLabel={t(lang, 'Đã chép', 'Copied')}
          />
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs<CidrTab>
          value={tab}
          onChange={setTab}
          options={[
            { value: 'vlsm', label: t(lang, 'IPv4 & Chia VLSM', 'IPv4 & VLSM Split') },
            { value: 'overlap', label: t(lang, 'Quét Trùng CIDR', 'Overlap Detector') },
            { value: 'ipv6', label: t(lang, 'IPv6 128-bit CIDR', 'IPv6 128-bit CIDR') },
          ]}
        />
        <div className="flex flex-wrap gap-2">
          {CIDR_PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p.id)}
              className="px-2.5 py-1.5 rounded-lg text-xs border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {lang === 'vi' ? p.labelVi : p.labelEn}
            </button>
          ))}
        </div>
      </div>

      {tab === 'vlsm' && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <StatTile
              label={t(lang, 'Dải Mạng Chuẩn Hóa', 'Normalized Network')}
              value={ipv4Info.valid ? ipv4Info.normalized : 'INVALID'}
              sub={ipv4Info.valid ? ipv4Info.scope : ipv4Info.error}
              tone={ipv4Info.valid ? 'cyan' : 'rose'}
            />
            <StatTile
              label={t(lang, 'Host Khả Dụng', 'Usable Host IPs')}
              value={ipv4Info.valid ? ipv4Info.usableHosts.toLocaleString('en-US') : '0'}
              sub={ipv4Info.valid ? `${ipv4Info.firstUsable} → ${ipv4Info.lastUsable}` : '-'}
              tone="emerald"
            />
            <StatTile
              label={t(lang, 'Mặt Nạ & Wildcard', 'Netmask / Wildcard')}
              value={ipv4Info.valid ? ipv4Info.netmask : '-'}
              sub={ipv4Info.valid ? `Wildcard: ${ipv4Info.wildcardMask}` : '-'}
            />
            <StatTile
              label={t(lang, 'Hiệu Suất Phân Bổ VLSM', 'VLSM Allocation Fill')}
              value={`${vlsm.utilizationPct}%`}
              sub={`${vlsm.totalFree.toLocaleString('en-US')} ${t(lang, 'IP còn trống', 'IPs free')}`}
              tone={vlsm.valid ? 'amber' : 'rose'}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <Panel title={t(lang, 'Dải Gốc & Nhu Cầu Subnet', 'Parent CIDR & Subnet Demands')} className="lg:col-span-5">
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                    {t(lang, 'Khối IPv4 CIDR gốc', 'Parent IPv4 CIDR Block')}
                  </label>
                  <input
                    type="text"
                    value={parentCidr}
                    onChange={(e) => setParentCidr(e.target.value)}
                    className="input-pro w-full rounded-lg px-3 py-2 font-mono-num text-sm"
                    placeholder="10.20.0.0/16"
                  />
                  {ipv4Info.valid && (
                    <div className="mt-2 p-2.5 rounded-lg bg-[var(--bg-elevated)]/70 border border-[var(--border-hairline)] font-mono-num text-[11px] space-y-1 text-[var(--text-secondary)] overflow-x-auto">
                      <div>IP:   {ipv4Info.binaryIp}</div>
                      <div>MASK: {ipv4Info.binaryMask}</div>
                    </div>
                  )}
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--text-secondary)]">
                      {t(lang, 'Danh sách Subnet cần chia', 'VLSM Subnet Requirements')}
                    </span>
                    <button
                      type="button"
                      onClick={addRequirement}
                      className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs bg-[var(--accent-cyan-soft)] text-accent-cyan border border-cyan-600/30 cursor-pointer"
                    >
                      <IconPlus className="w-3.5 h-3.5" />
                      {t(lang, 'Thêm Subnet', 'Add Subnet')}
                    </button>
                  </div>

                  {requirements.map((req, idx) => (
                    <div key={req.id} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={req.name}
                        onChange={(e) =>
                          setRequirements((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, name: e.target.value } : item)),
                          )
                        }
                        className="input-pro flex-1 min-w-0 rounded-lg px-2.5 py-1.5 text-xs"
                        aria-label="Subnet Name"
                      />
                      <input
                        type="number"
                        min={1}
                        max={16777214}
                        value={req.hostsNeeded}
                        onChange={(e) =>
                          setRequirements((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, hostsNeeded: Math.max(1, Number(e.target.value) || 1) } : item,
                            ),
                          )
                        }
                        className="input-pro w-24 rounded-lg px-2.5 py-1.5 font-mono-num text-xs text-right"
                        aria-label="Hosts Needed"
                      />
                      <button
                        type="button"
                        onClick={() => setRequirements((prev) => prev.filter((_, i) => i !== idx))}
                        className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-accent-rose cursor-pointer"
                        aria-label="Remove subnet"
                      >
                        <IconTrash className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>

                {!vlsm.valid && vlsm.error && (
                  <div className="p-3 rounded-lg bg-[var(--accent-rose-soft)] border border-rose-500/30 text-xs text-accent-rose">
                    {vlsm.error}
                  </div>
                )}
              </div>
            </Panel>

            <Panel title={t(lang, 'Bản Đồ Không Gian Địa Chỉ & Bảng VLSM', 'Address Space Bar & VLSM Allocation')} className="lg:col-span-7">
              <div className="space-y-4">
                <div className="rounded-lg bg-[var(--bg-elevated)]/60 border border-[var(--border-hairline)] p-3">
                  <svg viewBox="0 0 640 52" className="w-full h-auto block" role="img" aria-label="CIDR Address Space Allocation">
                    <rect x="0" y="6" width="640" height="28" rx="6" fill="var(--bg-subtle)" />
                    {vlsm.allocations.map((a, idx) => {
                      const x = (a.offsetPct / 100) * 640;
                      const w = Math.max(2, (a.widthPct / 100) * 640);
                      return (
                        <g key={a.id}>
                          <rect x={x} y="6" width={w} height="28" fill={BAR_COLORS[idx % BAR_COLORS.length]} opacity="0.9" />
                          {w >= 48 && (
                            <text x={x + w / 2} y="24" textAnchor="middle" fontSize="10" fontWeight="700" fill="#090b10" fontFamily="JetBrains Mono, monospace">
                              /{a.prefix}
                            </text>
                          )}
                        </g>
                      );
                    })}
                    <text x="0" y="48" fontSize="10" fill="currentColor" opacity="0.7" fontFamily="JetBrains Mono, monospace">
                      {ipv4Info.valid ? ipv4Info.networkAddress : ''}
                    </text>
                    <text x="640" y="48" textAnchor="end" fontSize="10" fill="currentColor" opacity="0.7" fontFamily="JetBrains Mono, monospace">
                      {ipv4Info.valid ? ipv4Info.broadcastAddress : ''}
                    </text>
                  </svg>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="hairline-b text-[var(--text-muted)] text-left font-mono-num">
                        <th className="py-2 pr-3">SUBNET</th>
                        <th className="py-2 pr-3">CIDR</th>
                        <th className="py-2 pr-3">{t(lang, 'DẢI HOST', 'HOST RANGE')}</th>
                        <th className="py-2 pr-3 text-right">{t(lang, 'CẦN / CẤP', 'NEED / CAP')}</th>
                        <th className="py-2 text-right">UTIL</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-hairline)] font-mono-num">
                      {vlsm.allocations.map((a, idx) => (
                        <tr key={a.id}>
                          <td className="py-2 pr-3 font-sans font-medium text-[var(--text-primary)] flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-xs shrink-0" style={{ backgroundColor: BAR_COLORS[idx % BAR_COLORS.length] }} />
                            <span className="truncate">{a.name}</span>
                          </td>
                          <td className="py-2 pr-3 text-accent-cyan font-semibold">{a.cidr}</td>
                          <td className="py-2 pr-3 text-[var(--text-secondary)] whitespace-nowrap">
                            {a.firstUsable} – {a.lastUsable}
                          </td>
                          <td className="py-2 pr-3 text-right">
                            {a.hostsNeeded.toLocaleString('en-US')} / {a.usableHosts.toLocaleString('en-US')}
                          </td>
                          <td className="py-2 text-right text-accent-emerald">{a.utilizationPct}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {vlsm.freeBlocks.length > 0 && (
                  <div className="pt-2 hairline-t">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                      {t(lang, 'Khối CIDR dư chưa cấp phát', 'Unallocated Free CIDR Remainder Blocks')}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {vlsm.freeBlocks.slice(0, 8).map((fb) => (
                        <span
                          key={fb.cidr}
                          className="font-mono-num text-[11px] px-2 py-0.5 rounded bg-[var(--bg-elevated)] border border-[var(--border-hairline)] text-[var(--text-secondary)]"
                        >
                          {fb.cidr} ({fb.totalAddresses.toLocaleString('en-US')})
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </Panel>
          </div>
        </>
      )}

      {tab === 'overlap' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Panel title={t(lang, 'Danh Sách Khối CIDR Cần Kiểm Tra', 'CIDR Blocks (One per Line)')} className="lg:col-span-5">
            <textarea
              rows={9}
              value={overlapInput}
              onChange={(e) => setOverlapInput(e.target.value)}
              className="input-pro w-full rounded-lg p-3 font-mono-num text-xs"
            />
            <div className="mt-2 text-xs text-[var(--text-muted)]">
              {t(lang, 'Đã phân tích:', 'Parsed:')} {overlapReport.parsed.length} CIDR ·{' '}
              {t(lang, 'Tổng IP duy nhất:', 'Unique Space:')}{' '}
              <span className="font-mono-num text-[var(--text-primary)]">
                {overlapReport.totalUniqueSpace.toLocaleString('en-US')}
              </span>
            </div>
          </Panel>

          <Panel title={t(lang, 'Kết Quả Quét Chồng Lấn (Overlap Report)', 'Overlap & Containment Findings')} className="lg:col-span-7">
            <div className="space-y-3">
              {overlapReport.overlaps.length === 0 ? (
                <div className="p-4 rounded-lg bg-[var(--accent-emerald-soft)] border border-emerald-600/30 text-xs font-medium text-accent-emerald">
                  {t(lang, 'Không phát hiện trùng lặp! Toàn bộ các dải mạng đều tách biệt an toàn.', 'Zero CIDR overlaps detected. All subnet blocks are cleanly disjoint.')}
                </div>
              ) : (
                overlapReport.overlaps.map((o, idx) => (
                  <div
                    key={`${o.a}-${o.b}-${idx}`}
                    className="p-3 rounded-lg bg-[var(--accent-rose-soft)] border border-rose-500/30 space-y-1"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono-num text-xs font-bold text-accent-rose">
                        {o.a} ∩ {o.b}
                      </span>
                      <span className="font-mono-num text-[10px] px-2 py-0.5 rounded bg-[var(--bg-surface)] text-accent-rose border border-rose-500/30">
                        {o.relation}
                      </span>
                    </div>
                    <div className="font-mono-num text-[11px] text-[var(--text-secondary)]">
                      {t(lang, 'Vùng trùng:', 'Colliding Range:')} {o.overlapStart} – {o.overlapEnd} ({o.overlapAddresses.toLocaleString('en-US')} IPs)
                    </div>
                  </div>
                ))
              )}

              {overlapReport.visualBlocks.length > 0 && (
                <div className="space-y-1.5 pt-2">
                  {overlapReport.visualBlocks.map((b, i) => (
                    <div key={`${b.cidr}-${i}`} className="flex items-center gap-2 text-[11px] font-mono-num">
                      <span className="w-32 shrink-0 truncate">{b.cidr}</span>
                      <div className="flex-1 h-4 rounded bg-[var(--bg-elevated)] relative overflow-hidden">
                        <div
                          className={`absolute top-0 bottom-0 rounded ${b.hasOverlap ? 'bg-rose-500/80' : 'bg-cyan-500/80'}`}
                          style={{ left: `${b.offsetPct}%`, width: `${b.widthPct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Panel>
        </div>
      )}

      {tab === 'ipv6' && (
        <Panel title={t(lang, 'Bộ Phân Tích IPv6 128-Bit (BigInt)', '128-Bit IPv6 CIDR Inspector')}>
          <div className="space-y-4">
            <input
              type="text"
              value={ipv6Input}
              onChange={(e) => setIpv6Input(e.target.value)}
              className="input-pro w-full max-w-xl rounded-lg px-3 py-2 font-mono-num text-sm"
              placeholder="2001:db8:cafe:100::/56"
            />
            {ipv6Info.valid ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono-num text-xs">
                <div className="surface-elevated rounded-lg p-3 space-y-1">
                  <div className="text-[var(--text-muted)] text-[10px] uppercase">{t(lang, 'Dạng Nén Chuẩn (RFC 5952)', 'Compressed CIDR')}</div>
                  <div className="text-sm font-bold text-accent-cyan break-all">{ipv6Info.compressed}</div>
                </div>
                <div className="surface-elevated rounded-lg p-3 space-y-1">
                  <div className="text-[var(--text-muted)] text-[10px] uppercase">{t(lang, 'Phân Loại Phạm Vi', 'Address Scope')}</div>
                  <div className="text-sm font-bold text-accent-emerald">{ipv6Info.scope}</div>
                </div>
                <div className="surface-elevated rounded-lg p-3 space-y-1 md:col-span-2">
                  <div className="text-[var(--text-muted)] text-[10px] uppercase">{t(lang, 'Dạng Mở Rộng 128-Bit Đầy Đủ', 'Full Expanded 128-Bit Address')}</div>
                  <div className="text-xs text-[var(--text-primary)] break-all">{ipv6Info.expanded}</div>
                </div>
                <div className="surface-elevated rounded-lg p-3 space-y-1">
                  <div className="text-[var(--text-muted)] text-[10px] uppercase">{t(lang, 'Địa Chỉ Đầu Mạng', 'Network Start')}</div>
                  <div className="break-all">{ipv6Info.networkStart}</div>
                </div>
                <div className="surface-elevated rounded-lg p-3 space-y-1">
                  <div className="text-[var(--text-muted)] text-[10px] uppercase">{t(lang, 'Địa Chỉ Cuối Mạng', 'Network End')}</div>
                  <div className="break-all">{ipv6Info.networkEnd}</div>
                </div>
                <div className="surface-elevated rounded-lg p-3 space-y-1 md:col-span-2">
                  <div className="text-[var(--text-muted)] text-[10px] uppercase">{t(lang, 'Tổng Số Địa Chỉ Trong Khối', 'Total Addresses')}</div>
                  <div className="text-accent-amber font-bold">{ipv6Info.totalAddressesLabel} ({ipv6Info.hostBits} host bits)</div>
                </div>
              </div>
            ) : (
              <div className="p-3 rounded-lg bg-[var(--accent-rose-soft)] text-accent-rose text-xs">
                {ipv6Info.error}
              </div>
            )}
          </div>
        </Panel>
      )}
    </div>
  );
}
