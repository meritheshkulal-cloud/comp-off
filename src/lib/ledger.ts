import type {
  AllocationMode,
  AllocationToLeave,
  ComputedLedger,
  EnrichedLeaveEntry,
  EnrichedOvertimeEntry,
  LeaveEntry,
  ManualAllocation,
  MatchOrder,
  MonthlyBucket,
  OvertimeEntry,
  OvertimeSourceLink,
} from '@/src/types/timebank';

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDuration(totalMinutes: number): string {
  const abs = Math.abs(Math.round(totalMinutes));
  const sign = totalMinutes < 0 ? '-' : '';
  const hours = Math.floor(abs / 60);
  const minutes = abs % 60;
  if (hours === 0) return `${sign}${minutes}m`;
  if (minutes === 0) return `${sign}${hours}h`;
  return `${sign}${hours}h ${minutes}m`;
}

export function formatDurationCompact(totalMinutes: number): string {
  const abs = Math.abs(Math.round(totalMinutes));
  const hours = Math.floor(abs / 60);
  const minutes = abs % 60;
  if (hours === 0) return `${minutes} min`;
  if (minutes === 0) return hours === 1 ? '1 hr' : `${hours} hrs`;
  return `${hours}h ${minutes}m`;
}

export function formatDays(minutes: number, workdayMinutes: number): string {
  if (workdayMinutes <= 0) return '0.00 days';
  const days = minutes / workdayMinutes;
  const rounded = Math.round(days * 100) / 100;
  return `${rounded.toFixed(rounded % 1 === 0 ? 1 : 2)} ${Math.abs(rounded) === 1 ? 'day' : 'days'}`;
}

function parseIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y || 2026, (m || 1) - 1, d || 1));
}

export function formatDateShort(iso: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const dt = parseIsoDate(iso);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatDateFull(iso: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const dt = parseIsoDate(iso);
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
}

export function formatMonthLabel(monthKey: string): { label: string; shortLabel: string } {
  const [y, m] = monthKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y || 2026, (m || 1) - 1, 1));
  const label = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt);
  const shortLabel = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    timeZone: 'UTC',
  }).format(dt);
  return { label, shortLabel };
}

export function daysBetween(fromIso: string, toIso: string): number {
  const a = parseIsoDate(fromIso).getTime();
  const b = parseIsoDate(toIso).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

export function computeTimeDiffMinutes(startTime: string, endTime: string): number | null {
  if (!/^\d{2}:\d{2}$/.test(startTime) || !/^\d{2}:\d{2}$/.test(endTime)) return null;
  const [sh, sm] = startTime.split(':').map(Number);
  const [eh, em] = endTime.split(':').map(Number);
  const startTotal = sh * 60 + sm;
  let endTotal = eh * 60 + em;
  if (endTotal <= startTotal) {
    // Allow overnight wrap if user stayed past midnight
    endTotal += 24 * 60;
  }
  const diff = endTotal - startTotal;
  return diff >= 1 && diff <= 1440 ? diff : null;
}

function compareAsc(a: { date: string; createdAtMs: number; id: string }, b: { date: string; createdAtMs: number; id: string }): number {
  if (a.date !== b.date) return a.date.localeCompare(b.date);
  if (a.createdAtMs !== b.createdAtMs) return a.createdAtMs - b.createdAtMs;
  return a.id.localeCompare(b.id);
}

function compareDesc(a: { date: string; createdAtMs: number; id: string }, b: { date: string; createdAtMs: number; id: string }): number {
  return compareAsc(b, a);
}

export function computeLedger(
  overtimeEntries: OvertimeEntry[],
  leaveEntries: LeaveEntry[],
  matchOrder: MatchOrder = 'fifo',
): ComputedLedger {
  // Deterministic ordering for matching
  const sortedOvertimeForMatch = [...overtimeEntries].sort(
    matchOrder === 'fifo' ? compareAsc : compareDesc,
  );
  const sortedLeavesForMatch = [...leaveEntries].sort(compareAsc);

  const remainingByOtId = new Map<string, number>();
  const otMap = new Map<string, OvertimeEntry>();
  const usedByLeavesMap = new Map<string, AllocationToLeave[]>();

  for (const ot of overtimeEntries) {
    remainingByOtId.set(ot.id, ot.durationMinutes);
    otMap.set(ot.id, ot);
    usedByLeavesMap.set(ot.id, []);
  }

  const sourcesByLeaveId = new Map<string, OvertimeSourceLink[]>();
  for (const lv of leaveEntries) {
    sourcesByLeaveId.set(lv.id, []);
  }

  // Pass 1: Reserve explicit manual allocations first so manual picks are honored
  const remainingNeededByLeave = new Map<string, number>();
  for (const lv of sortedLeavesForMatch) {
    let needed = lv.durationMinutes;
    const sources = sourcesByLeaveId.get(lv.id)!;

    if (lv.allocationMode === 'manual' && lv.manualAllocations.length > 0) {
      for (const pick of lv.manualAllocations) {
        if (needed <= 0) break;
        const ot = otMap.get(pick.overtimeId);
        if (!ot) continue;
        const available = remainingByOtId.get(ot.id) ?? 0;
        if (available <= 0) continue;
        const take = Math.min(available, pick.minutes, needed);
        if (take <= 0) continue;

        remainingByOtId.set(ot.id, available - take);
        needed -= take;
        const held = daysBetween(ot.date, lv.date);

        sources.push({
          overtimeId: ot.id,
          overtimeDate: ot.date,
          overtimeStartTime: ot.startTime,
          overtimeEndTime: ot.endTime,
          overtimeNote: ot.note,
          overtimeDurationMinutes: ot.durationMinutes,
          minutesUsed: take,
          isManual: true,
          daysHeld: held,
        });

        usedByLeavesMap.get(ot.id)!.push({
          leaveId: lv.id,
          leaveDate: lv.date,
          leaveNote: lv.note,
          minutes: take,
          isManual: true,
          daysHeld: held,
        });
      }
    }

    remainingNeededByLeave.set(lv.id, needed);
  }

  // Pass 2: Fill remaining leave minutes automatically using FIFO or LIFO
  for (const lv of sortedLeavesForMatch) {
    let needed = remainingNeededByLeave.get(lv.id) ?? 0;
    if (needed <= 0) continue;
    const sources = sourcesByLeaveId.get(lv.id)!;

    // For FIFO/LIFO, prefer overtime entries from on or before the leave date first;
    // if none left, fall back to any remaining overtime entry so balances still reconcile.
    const candidatesBeforeOrOn = sortedOvertimeForMatch.filter(
      (ot) => (remainingByOtId.get(ot.id) ?? 0) > 0 && ot.date <= lv.date,
    );
    const candidatesAfter = sortedOvertimeForMatch.filter(
      (ot) => (remainingByOtId.get(ot.id) ?? 0) > 0 && ot.date > lv.date,
    );

    const orderedCandidates = [...candidatesBeforeOrOn, ...candidatesAfter];

    for (const ot of orderedCandidates) {
      if (needed <= 0) break;
      const available = remainingByOtId.get(ot.id) ?? 0;
      if (available <= 0) continue;
      const take = Math.min(available, needed);

      remainingByOtId.set(ot.id, available - take);
      needed -= take;
      const held = daysBetween(ot.date, lv.date);

      const existingSource = sources.find((s) => s.overtimeId === ot.id && !s.isManual);
      if (existingSource) {
        existingSource.minutesUsed += take;
      } else {
        sources.push({
          overtimeId: ot.id,
          overtimeDate: ot.date,
          overtimeStartTime: ot.startTime,
          overtimeEndTime: ot.endTime,
          overtimeNote: ot.note,
          overtimeDurationMinutes: ot.durationMinutes,
          minutesUsed: take,
          isManual: false,
          daysHeld: held,
        });
      }

      const otLinks = usedByLeavesMap.get(ot.id)!;
      const existingLink = otLinks.find((l) => l.leaveId === lv.id && !l.isManual);
      if (existingLink) {
        existingLink.minutes += take;
      } else {
        otLinks.push({
          leaveId: lv.id,
          leaveDate: lv.date,
          leaveNote: lv.note,
          minutes: take,
          isManual: false,
          daysHeld: held,
        });
      }
    }

    remainingNeededByLeave.set(lv.id, needed);
  }

  // Build enriched arrays sorted newest-first for UI display
  const overtimeWithUsage: EnrichedOvertimeEntry[] = [...overtimeEntries]
    .sort(compareDesc)
    .map((ot) => {
      const remainingMinutes = remainingByOtId.get(ot.id) ?? 0;
      const usedMinutes = ot.durationMinutes - remainingMinutes;
      const status =
        remainingMinutes === 0 ? 'redeemed' : usedMinutes > 0 ? 'partial' : 'available';
      const usedByLeaves = [...(usedByLeavesMap.get(ot.id) ?? [])].sort((a, b) =>
        a.leaveDate.localeCompare(b.leaveDate),
      );
      return {
        ...ot,
        usedMinutes,
        remainingMinutes,
        status,
        usedByLeaves,
      };
    });

  const leavesWithSources: EnrichedLeaveEntry[] = [...leaveEntries]
    .sort(compareDesc)
    .map((lv) => {
      const sources = [...(sourcesByLeaveId.get(lv.id) ?? [])].sort((a, b) =>
        a.overtimeDate.localeCompare(b.overtimeDate),
      );
      const coveredMinutes = sources.reduce((sum, s) => sum + s.minutesUsed, 0);
      const uncoveredMinutes = Math.max(0, lv.durationMinutes - coveredMinutes);
      const status =
        uncoveredMinutes === 0 ? 'covered' : coveredMinutes > 0 ? 'partial' : 'uncovered';
      return {
        ...lv,
        coveredMinutes,
        uncoveredMinutes,
        status,
        sources,
      };
    });

  const totalOvertimeMinutes = overtimeEntries.reduce((sum, e) => sum + e.durationMinutes, 0);
  const totalLeaveMinutes = leaveEntries.reduce((sum, e) => sum + e.durationMinutes, 0);
  const availableMinutes = totalOvertimeMinutes - totalLeaveMinutes;
  const uncoveredMinutes = leavesWithSources.reduce((sum, e) => sum + e.uncoveredMinutes, 0);

  // Build monthly series (last 6 active months, or current month window)
  const bucketMap = new Map<string, MonthlyBucket>();
  const ensureBucket = (monthKey: string) => {
    if (!bucketMap.has(monthKey)) {
      const { label, shortLabel } = formatMonthLabel(monthKey);
      bucketMap.set(monthKey, {
        monthKey,
        label,
        shortLabel,
        overtimeMinutes: 0,
        leaveMinutes: 0,
      });
    }
    return bucketMap.get(monthKey)!;
  };

  for (const ot of overtimeEntries) {
    ensureBucket(ot.date.slice(0, 7)).overtimeMinutes += ot.durationMinutes;
  }
  for (const lv of leaveEntries) {
    ensureBucket(lv.date.slice(0, 7)).leaveMinutes += lv.durationMinutes;
  }

  const monthlySeries = Array.from(bucketMap.values())
    .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
    .slice(-6);

  return {
    summary: {
      totalOvertimeMinutes,
      totalLeaveMinutes,
      availableMinutes,
      uncoveredMinutes,
      totalOvertimeCount: overtimeEntries.length,
      totalLeaveCount: leaveEntries.length,
      availableEntryCount: overtimeWithUsage.filter((e) => e.status === 'available').length,
      partialEntryCount: overtimeWithUsage.filter((e) => e.status === 'partial').length,
      redeemedEntryCount: overtimeWithUsage.filter((e) => e.status === 'redeemed').length,
      monthlySeries,
    },
    overtimeWithUsage,
    leavesWithSources,
  };
}

export function previewLeaveAllocation(
  overtimeEntries: OvertimeEntry[],
  leaveEntries: LeaveEntry[],
  draftDate: string,
  draftDurationMinutes: number,
  draftMode: AllocationMode,
  draftManual: ManualAllocation[],
  matchOrder: MatchOrder,
  editingLeaveId?: string,
): {
  sources: OvertimeSourceLink[];
  coveredMinutes: number;
  uncoveredMinutes: number;
  availablePoolBeforeLeave: EnrichedOvertimeEntry[];
} {
  const otherLeaves = editingLeaveId
    ? leaveEntries.filter((l) => l.id !== editingLeaveId)
    : leaveEntries;

  const baseLedger = computeLedger(overtimeEntries, otherLeaves, matchOrder);
  const availablePoolBeforeLeave = baseLedger.overtimeWithUsage
    .filter((ot) => ot.remainingMinutes > 0)
    .sort(matchOrder === 'fifo' ? compareAsc : compareDesc);

  const tempId = '__draft_leave__';
  const tempLeave: LeaveEntry = {
    id: tempId,
    ownerId: 'preview',
    date: draftDate || todayIso(),
    durationMinutes: Math.max(0, Math.round(draftDurationMinutes)),
    note: '',
    allocationMode: draftMode,
    manualAllocations: draftMode === 'manual' ? draftManual : [],
    createdAtMs: Date.now() + 100000,
    updatedAtMs: Date.now() + 100000,
  };

  if (tempLeave.durationMinutes <= 0) {
    return {
      sources: [],
      coveredMinutes: 0,
      uncoveredMinutes: 0,
      availablePoolBeforeLeave,
    };
  }

  const nextLedger = computeLedger(overtimeEntries, [...otherLeaves, tempLeave], matchOrder);
  const preview = nextLedger.leavesWithSources.find((l) => l.id === tempId);

  return {
    sources: preview?.sources ?? [],
    coveredMinutes: preview?.coveredMinutes ?? 0,
    uncoveredMinutes: preview?.uncoveredMinutes ?? tempLeave.durationMinutes,
    availablePoolBeforeLeave,
  };
}

function escapeCsv(value: string | number): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsvExport(ledger: ComputedLedger): string {
  const headers = [
    'Type',
    'Date',
    'Duration (min)',
    'Duration',
    'Start Time',
    'End Time',
    'Note / Reason',
    'Status',
    'Remaining (min)',
    'Linked Overtime / Leave Dates',
  ];

  const rows: string[][] = [];

  for (const ot of ledger.overtimeWithUsage) {
    const linked = ot.usedByLeaves
      .map((l) => `${l.leaveDate} (-${formatDuration(l.minutes)})`)
      .join('; ');
    rows.push([
      'Overtime',
      ot.date,
      String(ot.durationMinutes),
      formatDuration(ot.durationMinutes),
      ot.startTime,
      ot.endTime,
      ot.note,
      ot.status,
      String(ot.remainingMinutes),
      linked,
    ]);
  }

  for (const lv of ledger.leavesWithSources) {
    const linked = lv.sources
      .map((s) => `${s.overtimeDate} (+${formatDuration(s.minutesUsed)})`)
      .join('; ');
    rows.push([
      'Leave',
      lv.date,
      String(lv.durationMinutes),
      formatDuration(lv.durationMinutes),
      '',
      '',
      lv.note,
      lv.status,
      String(lv.uncoveredMinutes > 0 ? -lv.uncoveredMinutes : 0),
      linked,
    ]);
  }

  rows.sort((a, b) => b[1].localeCompare(a[1]));

  return [headers, ...rows].map((r) => r.map(escapeCsv).join(',')).join('\n');
}

export function downloadFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
