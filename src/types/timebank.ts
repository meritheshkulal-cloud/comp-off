export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export type AllocationMode = 'auto' | 'manual';
export type MatchOrder = 'fifo' | 'lifo';
export type ActiveView = 'overview' | 'overtime' | 'leave' | 'settings';

export interface ManualAllocation {
  overtimeId: string;
  minutes: number;
}

export interface OvertimeEntry {
  id: string;
  ownerId: string;
  date: string; // YYYY-MM-DD
  durationMinutes: number;
  startTime: string; // HH:MM or ''
  endTime: string; // HH:MM or ''
  note: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface LeaveEntry {
  id: string;
  ownerId: string;
  date: string; // YYYY-MM-DD
  durationMinutes: number;
  note: string;
  allocationMode: AllocationMode;
  manualAllocations: ManualAllocation[];
  createdAtMs: number;
  updatedAtMs: number;
}

export interface UserPreferences {
  workdayMinutes: number;
  matchOrder: MatchOrder;
}

export interface AllocationToLeave {
  leaveId: string;
  leaveDate: string;
  leaveNote: string;
  minutes: number;
  isManual: boolean;
  daysHeld: number;
}

export interface OvertimeSourceLink {
  overtimeId: string;
  overtimeDate: string;
  overtimeStartTime: string;
  overtimeEndTime: string;
  overtimeNote: string;
  overtimeDurationMinutes: number;
  minutesUsed: number;
  isManual: boolean;
  daysHeld: number;
}

export type OvertimeStatus = 'available' | 'partial' | 'redeemed';
export type LeaveStatus = 'covered' | 'partial' | 'uncovered';

export interface EnrichedOvertimeEntry extends OvertimeEntry {
  usedMinutes: number;
  remainingMinutes: number;
  status: OvertimeStatus;
  usedByLeaves: AllocationToLeave[];
}

export interface EnrichedLeaveEntry extends LeaveEntry {
  coveredMinutes: number;
  uncoveredMinutes: number;
  status: LeaveStatus;
  sources: OvertimeSourceLink[];
}

export interface MonthlyBucket {
  monthKey: string; // YYYY-MM
  label: string; // e.g. Dec 2026
  shortLabel: string; // e.g. Dec
  overtimeMinutes: number;
  leaveMinutes: number;
}

export interface LedgerSummary {
  totalOvertimeMinutes: number;
  totalLeaveMinutes: number;
  availableMinutes: number;
  uncoveredMinutes: number;
  totalOvertimeCount: number;
  totalLeaveCount: number;
  availableEntryCount: number;
  partialEntryCount: number;
  redeemedEntryCount: number;
  monthlySeries: MonthlyBucket[];
}

export interface ComputedLedger {
  summary: LedgerSummary;
  overtimeWithUsage: EnrichedOvertimeEntry[];
  leavesWithSources: EnrichedLeaveEntry[];
}

export interface OvertimeInput {
  date: string;
  durationMinutes: number;
  startTime: string;
  endTime: string;
  note: string;
}

export interface LeaveInput {
  date: string;
  durationMinutes: number;
  note: string;
  allocationMode: AllocationMode;
  manualAllocations: ManualAllocation[];
}
