import type { LeaveInput, ManualAllocation, OvertimeInput, UserPreferences } from '@/src/types/timebank';

// Synced verbatim with firebase-blueprint.json constraints
export const SCHEMA_LIMITS = {
  ID_MAX_LENGTH: 128,
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
  DATE_LENGTH: 10,
  DATE_PATTERN: /^\d{4}-\d{2}-\d{2}$/,
  TIME_MAX_LENGTH: 5,
  TIME_PATTERN: /^$|^\d{2}:\d{2}$/,
  NOTE_MAX_LENGTH: 200,
  DURATION_MIN: 1,
  DURATION_MAX: 1440,
  MANUAL_ALLOCATIONS_MAX: 20,
  WORKDAY_MIN: 60,
  WORKDAY_MAX: 1440,
} as const;

export function sanitizeNote(note: string): string {
  return note.trim().slice(0, SCHEMA_LIMITS.NOTE_MAX_LENGTH);
}

export function sanitizeTime(value: string): string {
  const trimmed = value.trim().slice(0, SCHEMA_LIMITS.TIME_MAX_LENGTH);
  return SCHEMA_LIMITS.TIME_PATTERN.test(trimmed) ? trimmed : '';
}

export function validateOvertimeInput(input: OvertimeInput): string | null {
  if (!SCHEMA_LIMITS.DATE_PATTERN.test(input.date)) {
    return 'Please choose a valid date (YYYY-MM-DD).';
  }
  const duration = Math.round(input.durationMinutes);
  if (!Number.isInteger(duration) || duration < SCHEMA_LIMITS.DURATION_MIN || duration > SCHEMA_LIMITS.DURATION_MAX) {
    return 'Duration must be between 1 minute and 24 hours (1,440 min).';
  }
  if (!SCHEMA_LIMITS.TIME_PATTERN.test(input.startTime) || !SCHEMA_LIMITS.TIME_PATTERN.test(input.endTime)) {
    return 'Start and end times must use HH:MM format.';
  }
  if (input.note.length > SCHEMA_LIMITS.NOTE_MAX_LENGTH) {
    return `Note must be ${SCHEMA_LIMITS.NOTE_MAX_LENGTH} characters or fewer.`;
  }
  return null;
}

export function validateManualAllocations(allocs: ManualAllocation[]): string | null {
  if (allocs.length > SCHEMA_LIMITS.MANUAL_ALLOCATIONS_MAX) {
    return `You can manually link up to ${SCHEMA_LIMITS.MANUAL_ALLOCATIONS_MAX} overtime entries per leave.`;
  }
  for (const item of allocs) {
    if (!SCHEMA_LIMITS.ID_PATTERN.test(item.overtimeId) || item.overtimeId.length > SCHEMA_LIMITS.ID_MAX_LENGTH) {
      return 'Invalid overtime reference selected.';
    }
    if (!Number.isInteger(item.minutes) || item.minutes < SCHEMA_LIMITS.DURATION_MIN || item.minutes > SCHEMA_LIMITS.DURATION_MAX) {
      return 'Each linked allocation must be between 1 and 1,440 minutes.';
    }
  }
  return null;
}

export function validateLeaveInput(input: LeaveInput): string | null {
  if (!SCHEMA_LIMITS.DATE_PATTERN.test(input.date)) {
    return 'Please choose a valid leave date (YYYY-MM-DD).';
  }
  const duration = Math.round(input.durationMinutes);
  if (!Number.isInteger(duration) || duration < SCHEMA_LIMITS.DURATION_MIN || duration > SCHEMA_LIMITS.DURATION_MAX) {
    return 'Leave duration must be between 1 minute and 24 hours (1,440 min).';
  }
  if (input.note.length > SCHEMA_LIMITS.NOTE_MAX_LENGTH) {
    return `Reason must be ${SCHEMA_LIMITS.NOTE_MAX_LENGTH} characters or fewer.`;
  }
  if (input.allocationMode !== 'auto' && input.allocationMode !== 'manual') {
    return 'Invalid allocation mode.';
  }
  if (input.allocationMode === 'manual') {
    return validateManualAllocations(input.manualAllocations);
  }
  return null;
}

export function validatePreferences(prefs: UserPreferences): string | null {
  if (
    !Number.isInteger(prefs.workdayMinutes) ||
    prefs.workdayMinutes < SCHEMA_LIMITS.WORKDAY_MIN ||
    prefs.workdayMinutes > SCHEMA_LIMITS.WORKDAY_MAX
  ) {
    return 'Standard workday must be between 1 hour and 24 hours.';
  }
  if (prefs.matchOrder !== 'fifo' && prefs.matchOrder !== 'lifo') {
    return 'Invalid matching order.';
  }
  return null;
}
