export type HubCode = 'VN' | 'US-EST' | 'US-PST' | 'EU-CET' | 'SGP' | 'TYO';
export type AvailabilityBand = 'CORE' | 'FLEX' | 'SLEEP';

export interface TeamHubConfig {
  code: HubCode;
  cityEn: string;
  cityVi: string;
  iana: string;
  enabled: boolean;
  workStartHour: number; // e.g., 9
  workEndHour: number;   // e.g., 18 (exclusive, so 9..17 are core hours)
}

export interface HubSlotCell {
  code: HubCode;
  localHour: number;
  localLabel: string;
  dayShift: -1 | 0 | 1;
  band: AvailabilityBand;
  utcOffsetHours: number;
}

export interface GlobalOverlapHour {
  utcHour: number;
  utcLabel: string;
  cells: HubSlotCell[];
  coreCount: number;
  flexCount: number;
  sleepCount: number;
  overlapScore: number; // 0..100
  isGolden: boolean;
}

export interface MeetingOverlapReport {
  referenceDateIso: string;
  activeHubs: TeamHubConfig[];
  hours: GlobalOverlapHour[];
  goldenHours: GlobalOverlapHour[];
  topRecommendedSlots: GlobalOverlapHour[];
  bestSlot: GlobalOverlapHour | null;
  calendarInviteText: string;
}

export const DEFAULT_TEAM_HUBS: readonly TeamHubConfig[] = [
  { code: 'VN', cityEn: 'Ho Chi Minh (VN)', cityVi: 'TP.HCM / Hà Nội (VN)', iana: 'Asia/Ho_Chi_Minh', enabled: true, workStartHour: 9, workEndHour: 18 },
  { code: 'US-EST', cityEn: 'New York (US-EST)', cityVi: 'New York (US-EST)', iana: 'America/New_York', enabled: true, workStartHour: 9, workEndHour: 18 },
  { code: 'US-PST', cityEn: 'San Francisco (US-PST)', cityVi: 'San Francisco (US-PST)', iana: 'America/Los_Angeles', enabled: false, workStartHour: 9, workEndHour: 18 },
  { code: 'EU-CET', cityEn: 'Berlin (EU-CET)', cityVi: 'Berlin / Paris (EU-CET)', iana: 'Europe/Berlin', enabled: true, workStartHour: 9, workEndHour: 18 },
  { code: 'SGP', cityEn: 'Singapore (SGP)', cityVi: 'Singapore (SGP)', iana: 'Asia/Singapore', enabled: false, workStartHour: 9, workEndHour: 18 },
  { code: 'TYO', cityEn: 'Tokyo (TYO)', cityVi: 'Tokyo (TYO)', iana: 'Asia/Tokyo', enabled: false, workStartHour: 9, workEndHour: 18 },
];

export const MEETING_PRESETS: readonly {
  id: string;
  labelVi: string;
  labelEn: string;
  enabledCodes: readonly HubCode[];
}[] = [
  {
    id: 'vn-eu-us-east',
    labelVi: 'VN + EU-CET + US-EST (Toàn cầu)',
    labelEn: 'VN + EU-CET + US-EST (Global Triad)',
    enabledCodes: ['VN', 'EU-CET', 'US-EST'],
  },
  {
    id: 'vn-us-west',
    labelVi: 'VN + Silicon Valley (US-PST)',
    labelEn: 'VN + Silicon Valley (US-PST)',
    enabledCodes: ['VN', 'US-PST'],
  },
  {
    id: 'apac-all',
    labelVi: 'APAC Tech Hub (VN + SGP + TYO)',
    labelEn: 'APAC Engineering (VN + SGP + TYO)',
    enabledCodes: ['VN', 'SGP', 'TYO'],
  },
  {
    id: 'all-six-hubs',
    labelVi: 'Cả 6 múi giờ (VN / US / EU / SGP / TYO)',
    labelEn: 'All 6 Global Hubs',
    enabledCodes: ['VN', 'US-EST', 'US-PST', 'EU-CET', 'SGP', 'TYO'],
  },
];

export function getIanaOffsetHoursAtDate(iana: string, utcDate: Date): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: iana,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(utcDate);

  const map: Record<string, number> = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = Number(p.value);
  }
  const localAsUtc = Date.UTC(
    map.year,
    map.month - 1,
    map.day,
    map.hour % 24,
    map.minute,
  );
  const diffHours = (localAsUtc - utcDate.getTime()) / 3_600_000;
  return Math.round(diffHours * 2) / 2;
}

export function classifyLocalHour(
  localHour: number,
  workStart: number,
  workEnd: number,
): AvailabilityBand {
  if (localHour >= workStart && localHour < workEnd) return 'CORE';
  const earlyFlex = (workStart - 2 + 24) % 24;
  const lateFlex = (workEnd + 2) % 24;
  // Simple linear check for standard daytime schedules
  if (
    (localHour >= workStart - 2 && localHour < workStart) ||
    (localHour >= workEnd && localHour <= workEnd + 3) ||
    (workStart < 2 && localHour >= earlyFlex) ||
    (workEnd > 21 && localHour < lateFlex)
  ) {
    return 'FLEX';
  }
  return 'SLEEP';
}

export function calculateMeetingOverlap(
  hubs: readonly TeamHubConfig[],
  referenceDateIso = '2026-12-04',
  meetingTitle = 'Architecture & Sprint Sync',
  durationMinutes = 45,
): MeetingOverlapReport {
  const activeHubs = hubs.filter((h) => h.enabled);
  const baseDateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(referenceDateIso.trim());
  const y = baseDateMatch ? Number(baseDateMatch[1]) : 2026;
  const m = baseDateMatch ? Number(baseDateMatch[2]) : 12;
  const d = baseDateMatch ? Number(baseDateMatch[3]) : 4;
  const normalizedDate = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;

  // Compute DST-accurate UTC offset per active hub at noon UTC of reference date
  const refNoon = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  const offsets = new Map<HubCode, number>();
  for (const h of activeHubs) {
    offsets.set(h.code, getIanaOffsetHoursAtDate(h.iana, refNoon));
  }

  const hours: GlobalOverlapHour[] = [];

  for (let utcHour = 0; utcHour < 24; utcHour++) {
    let coreCount = 0;
    let flexCount = 0;
    let sleepCount = 0;
    let scoreSum = 0;

    const cells: HubSlotCell[] = activeHubs.map((hub) => {
      const offset = offsets.get(hub.code) ?? 0;
      const rawLocal = utcHour + offset;
      const dayShift: -1 | 0 | 1 = rawLocal < 0 ? -1 : rawLocal >= 24 ? 1 : 0;
      const localHour = ((Math.floor(rawLocal) % 24) + 24) % 24;
      const band = classifyLocalHour(localHour, hub.workStartHour, hub.workEndHour);

      if (band === 'CORE') {
        coreCount++;
        scoreSum += 100;
      } else if (band === 'FLEX') {
        flexCount++;
        scoreSum += 55;
      } else {
        sleepCount++;
      }

      const daySuffix = dayShift === 1 ? ' +1d' : dayShift === -1 ? ' -1d' : '';
      return {
        code: hub.code,
        localHour,
        localLabel: `${String(localHour).padStart(2, '0')}:00${daySuffix}`,
        dayShift,
        band,
        utcOffsetHours: offset,
      };
    });

    const overlapScore = activeHubs.length > 0 ? Math.round(scoreSum / activeHubs.length) : 0;
    const isGolden = activeHubs.length > 0 && coreCount === activeHubs.length;

    hours.push({
      utcHour,
      utcLabel: `${String(utcHour).padStart(2, '0')}:00 UTC`,
      cells,
      coreCount,
      flexCount,
      sleepCount,
      overlapScore,
      isGolden,
    });
  }

  const goldenHours = hours.filter((h) => h.isGolden);
  const topRecommendedSlots = [...hours]
    .sort((a, b) => b.overlapScore - a.overlapScore || a.sleepCount - b.sleepCount || a.utcHour - b.utcHour)
    .slice(0, 4);
  const bestSlot = topRecommendedSlots[0] ?? null;

  const inviteLines = [
    `Meeting: ${meetingTitle} (${durationMinutes} min)`,
    `Date: ${normalizedDate}`,
    bestSlot ? `Selected Slot: ${bestSlot.utcLabel} (Team Fit Score: ${bestSlot.overlapScore}/100)` : 'No active hubs selected',
    '',
    ...(bestSlot
      ? bestSlot.cells.map(
          (c) => `- ${c.code.padEnd(6, ' ')}: ${c.localLabel.padEnd(9, ' ')} [UTC${c.utcOffsetHours >= 0 ? '+' : ''}${c.utcOffsetHours}] (${c.band})`,
        )
      : []),
  ];

  return {
    referenceDateIso: normalizedDate,
    activeHubs,
    hours,
    goldenHours,
    topRecommendedSlots,
    bestSlot,
    calendarInviteText: inviteLines.join('\n'),
  };
}
