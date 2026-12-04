import { useMemo, useState } from 'react';
import {
  DEFAULT_TEAM_HUBS,
  MEETING_PRESETS,
  calculateMeetingOverlap,
  type HubCode,
  type TeamHubConfig,
} from '../engines/v5/meetingTzOverlapEngine';
import { t, type Lang } from '../i18n/toolsMeta';
import { CopyButton, Panel, StatTile, ToolHeader } from '../components/UiPrimitives';

export function MeetingTzOverlapTool({ lang }: { lang: Lang }) {
  const [hubs, setHubs] = useState<TeamHubConfig[]>([...DEFAULT_TEAM_HUBS]);
  const [dateIso, setDateIso] = useState('2026-12-04');
  const [meetingTitle, setMeetingTitle] = useState('Global Architecture & Sprint Sync');

  const report = useMemo(
    () => calculateMeetingOverlap(hubs, dateIso, meetingTitle, 45),
    [hubs, dateIso, meetingTitle],
  );

  const toggleHub = (code: HubCode) => {
    setHubs((prev) =>
      prev.map((h) => (h.code === code ? { ...h, enabled: !h.enabled } : h)),
    );
  };

  const applyPreset = (enabledCodes: readonly HubCode[]) => {
    setHubs((prev) =>
      prev.map((h) => ({ ...h, enabled: enabledCodes.includes(h.code) })),
    );
  };

  return (
    <div className="space-y-5">
      <ToolHeader
        code="30"
        accent="amber"
        title={t(lang, 'Lập Lịch Trùng Múi Giờ Team Toàn Cầu (VN / US-EST / US-PST / EU-CET / SGP / TYO)', 'Global Remote Team Timezone Overlap Planner (VN / US / EU / SGP / TYO)')}
        subtitle={t(
          lang,
          'Tìm khung giờ vàng giao nhau cho đội ngũ Remote xuyên lục địa có tính DST tự động theo ngày, chấm điểm phù hợp 0–100 và tạo mẫu mời họp đa múi giờ 1-click.',
          'DST-aware global timezone overlap matrix across VN, US-EST, US-PST, EU-CET, SGP & TYO with golden-window scoring (0–100), custom working hours, and 1-click calendar invite export.',
        )}
        actions={
          <CopyButton
            text={report.calendarInviteText}
            label={t(lang, 'Chép Lời Mời Họp', 'Copy Invite Block')}
            copiedLabel={t(lang, 'Đã chép', 'Copied')}
          />
        }
      />

      <div className="flex flex-wrap gap-2">
        {MEETING_PRESETS.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => applyPreset(p.enabledCodes)}
            className="px-2.5 py-1.5 rounded-lg text-xs border border-[var(--border-hairline)] bg-[var(--bg-elevated)] hover:border-[var(--border-strong)] cursor-pointer"
          >
            {lang === 'vi' ? p.labelVi : p.labelEn}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <StatTile label={t(lang, 'Khung Giờ Tối Ưu Nhất', 'Best Global Slot')} value={report.bestSlot ? report.bestSlot.utcLabel : 'None'} sub={report.bestSlot ? `Fit Score ${report.bestSlot.overlapScore}/100` : 'Enable hubs'} tone="emerald" />
        <StatTile label={t(lang, 'Giờ Vàng 100% Core', 'Golden Core Hours')} value={`${report.goldenHours.length} hrs`} sub={t(lang, 'Mọi đầu cầu trong giờ làm', 'All hubs in working hours')} tone={report.goldenHours.length > 0 ? 'amber' : 'rose'} />
        <StatTile label={t(lang, 'Số Đầu Cầu Tham Gia', 'Active Team Hubs')} value={`${report.activeHubs.length} / 6`} sub={report.activeHubs.map((h) => h.code).join(' · ')} tone="cyan" />
        <StatTile label={t(lang, 'Ngày Kiểm Tra DST', 'DST Reference Date')} value={report.referenceDateIso} sub="IANA Daylight-Saving Aware" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <Panel title={t(lang, 'Chọn Các Đầu Cầu & Giờ Làm Việc', 'Team Hubs & Working Hours')} className="lg:col-span-4">
          <div className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[var(--text-secondary)] mb-1">{t(lang, 'Ngày họp (DST)', 'Meeting Date')}</label>
                <input type="date" value={dateIso} onChange={(e) => setDateIso(e.target.value)} className="input-pro w-full rounded-lg px-2 py-1.5 font-mono-num" />
              </div>
              <div>
                <label className="block text-[var(--text-secondary)] mb-1">{t(lang, 'Tiêu đề cuộc họp', 'Meeting Title')}</label>
                <input type="text" value={meetingTitle} onChange={(e) => setMeetingTitle(e.target.value)} className="input-pro w-full rounded-lg px-2 py-1.5" />
              </div>
            </div>

            <div className="space-y-2 pt-1">
              {hubs.map((h, idx) => (
                <div
                  key={h.code}
                  className={`p-2.5 rounded-lg border transition-colors ${
                    h.enabled
                      ? 'bg-[var(--accent-amber-soft)]/50 border-amber-600/35'
                      : 'bg-[var(--bg-elevated)]/40 border-[var(--border-hairline)] opacity-65'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 font-semibold cursor-pointer">
                      <input type="checkbox" checked={h.enabled} onChange={() => toggleHub(h.code)} />
                      <span className="font-mono-num text-accent-amber">{h.code}</span>
                      <span className="text-[var(--text-primary)]">{lang === 'vi' ? h.cityVi : h.cityEn}</span>
                    </label>
                  </div>
                  {h.enabled && (
                    <div className="mt-2 flex items-center gap-2 font-mono-num text-[11px]">
                      <span className="text-[var(--text-muted)]">Core:</span>
                      <input
                        type="number"
                        min={0}
                        max={22}
                        value={h.workStartHour}
                        onChange={(e) =>
                          setHubs((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, workStartHour: Number(e.target.value) || 9 } : item)),
                          )
                        }
                        className="input-pro w-14 rounded px-1.5 py-0.5 text-center"
                      />
                      <span>–</span>
                      <input
                        type="number"
                        min={1}
                        max={24}
                        value={h.workEndHour}
                        onChange={(e) =>
                          setHubs((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, workEndHour: Number(e.target.value) || 18 } : item)),
                          )
                        }
                        className="input-pro w-14 rounded px-1.5 py-0.5 text-center"
                      />
                      <span className="text-[var(--text-muted)]">h</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </Panel>

        <Panel title={t(lang, 'Ma Trận Giao Nhau 24 Giờ (UTC 00:00 – 23:00)', '24-Hour Global Overlap Matrix')} className="lg:col-span-8">
          <div className="space-y-4">
            <div className="overflow-x-auto max-h-[380px]">
              <table className="w-full text-[11px] font-mono-num border-collapse">
                <thead className="sticky top-0 bg-[var(--bg-surface)]">
                  <tr className="hairline-b text-[var(--text-muted)] text-left">
                    <th className="py-2 pr-2">UTC</th>
                    {report.activeHubs.map((h) => (
                      <th key={h.code} className="py-2 pr-2">{h.code}</th>
                    ))}
                    <th className="py-2 text-right">FIT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-hairline)]">
                  {report.hours.map((row) => (
                    <tr
                      key={row.utcHour}
                      className={row.isGolden ? 'bg-[var(--accent-emerald-soft)]/35' : ''}
                    >
                      <td className="py-1.5 pr-2 font-bold text-[var(--text-primary)] whitespace-nowrap">
                        {String(row.utcHour).padStart(2, '0')}:00
                      </td>
                      {row.cells.map((c) => (
                        <td key={c.code} className="py-1.5 pr-2 whitespace-nowrap">
                          <span
                            className={`px-1.5 py-0.5 rounded ${
                              c.band === 'CORE'
                                ? 'bg-[var(--accent-emerald-soft)] text-accent-emerald font-semibold'
                                : c.band === 'FLEX'
                                  ? 'bg-[var(--accent-amber-soft)] text-accent-amber'
                                  : 'text-[var(--text-muted)]'
                            }`}
                          >
                            {c.localLabel}
                          </span>
                        </td>
                      ))}
                      <td className={`py-1.5 text-right font-bold ${row.overlapScore === 100 ? 'text-accent-emerald' : row.overlapScore >= 70 ? 'text-accent-amber' : 'text-[var(--text-muted)]'}`}>
                        {row.overlapScore}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="pt-2 hairline-t">
              <div className="text-[11px] font-semibold uppercase text-[var(--text-muted)] mb-1.5">
                {t(lang, 'Mẫu Lời Mời Họp Đề Xuất (Best Slot)', 'Recommended Calendar Invite Preview')}
              </div>
              <pre className="p-3 rounded-lg bg-[var(--bg-elevated)] border border-[var(--border-hairline)] font-mono-num text-[11px] whitespace-pre-wrap">
                {report.calendarInviteText}
              </pre>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
}
