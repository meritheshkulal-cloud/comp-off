import { useEffect, useMemo, useState } from 'react';
import { X, AlertCircle, Check } from 'lucide-react';
import {
  computeTimeDiffMinutes,
  formatDateShort,
  formatDuration,
  previewLeaveAllocation,
  todayIso,
} from '@/src/lib/ledger';
import { SCHEMA_LIMITS } from '@/src/lib/validation';
import type {
  AllocationMode,
  EnrichedLeaveEntry,
  EnrichedOvertimeEntry,
  LeaveEntry,
  LeaveInput,
  ManualAllocation,
  MatchOrder,
  OvertimeEntry,
  OvertimeInput,
} from '@/src/types/timebank';

export type ModalState =
  | { open: false }
  | { open: true; kind: 'overtime'; presetMinutes?: number; editing?: EnrichedOvertimeEntry }
  | { open: true; kind: 'leave'; presetMinutes?: number; editing?: EnrichedLeaveEntry };

interface EntryModalProps {
  state: ModalState;
  onClose: () => void;
  overtimeEntries: OvertimeEntry[];
  leaveEntries: LeaveEntry[];
  workdayMinutes: number;
  matchOrder: MatchOrder;
  onSaveOvertime: (input: OvertimeInput, editingId?: string) => Promise<void>;
  onSaveLeave: (input: LeaveInput, editingId?: string) => Promise<void>;
}

export function EntryModal({
  state,
  onClose,
  overtimeEntries,
  leaveEntries,
  workdayMinutes,
  matchOrder,
  onSaveOvertime,
  onSaveLeave,
}: EntryModalProps) {
  const [date, setDate] = useState(todayIso());
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [customHours, setCustomHours] = useState(1);
  const [customMins, setCustomMins] = useState(0);
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [note, setNote] = useState('');
  const [allocationMode, setAllocationMode] = useState<AllocationMode>('auto');
  const [manualPicks, setManualPicks] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!state.open) return;
    setError(null);
    setSaving(false);

    if (state.kind === 'overtime') {
      if (state.editing) {
        const mins = state.editing.durationMinutes;
        setDate(state.editing.date);
        setDurationMinutes(mins);
        setCustomHours(Math.floor(mins / 60));
        setCustomMins(mins % 60);
        setStartTime(state.editing.startTime);
        setEndTime(state.editing.endTime);
        setNote(state.editing.note);
      } else {
        const mins = state.presetMinutes ?? 60;
        setDate(todayIso());
        setDurationMinutes(mins);
        setCustomHours(Math.floor(mins / 60));
        setCustomMins(mins % 60);
        setStartTime('');
        setEndTime('');
        setNote('');
      }
    } else {
      if (state.editing) {
        const mins = state.editing.durationMinutes;
        setDate(state.editing.date);
        setDurationMinutes(mins);
        setCustomHours(Math.floor(mins / 60));
        setCustomMins(mins % 60);
        setNote(state.editing.note);
        setAllocationMode(state.editing.allocationMode);
        const picks: Record<string, number> = {};
        for (const item of state.editing.manualAllocations) {
          picks[item.overtimeId] = item.minutes;
        }
        setManualPicks(picks);
      } else {
        const mins = state.presetMinutes ?? 60;
        setDate(todayIso());
        setDurationMinutes(mins);
        setCustomHours(Math.floor(mins / 60));
        setCustomMins(mins % 60);
        setNote('');
        setAllocationMode('auto');
        setManualPicks({});
      }
    }
  }, [state]);

  useEffect(() => {
    if (!state.open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [state.open, onClose]);

  const applyDuration = (totalMins: number) => {
    const clamped = Math.max(0, Math.min(1440, Math.round(totalMins)));
    setDurationMinutes(clamped);
    setCustomHours(Math.floor(clamped / 60));
    setCustomMins(clamped % 60);
  };

  const handleHoursMinsChange = (hrs: number, mins: number) => {
    const safeHrs = Number.isFinite(hrs) ? Math.max(0, Math.min(24, Math.floor(hrs))) : 0;
    const safeMins = Number.isFinite(mins) ? Math.max(0, Math.min(59, Math.floor(mins))) : 0;
    setCustomHours(safeHrs);
    setCustomMins(safeMins);
    setDurationMinutes(Math.min(1440, safeHrs * 60 + safeMins));
  };

  const handleTimeWindowChange = (nextStart: string, nextEnd: string) => {
    setStartTime(nextStart);
    setEndTime(nextEnd);
    const diff = computeTimeDiffMinutes(nextStart, nextEnd);
    if (diff !== null) {
      applyDuration(diff);
    }
  };

  const manualAllocationsArray: ManualAllocation[] = useMemo(() => {
    return Object.entries(manualPicks)
      .filter(([, mins]) => mins > 0)
      .map(([overtimeId, minutes]) => ({ overtimeId, minutes: Math.round(minutes) }))
      .slice(0, SCHEMA_LIMITS.MANUAL_ALLOCATIONS_MAX);
  }, [manualPicks]);

  const leavePreview = useMemo(() => {
    if (!state.open || state.kind !== 'leave') return null;
    return previewLeaveAllocation(
      overtimeEntries,
      leaveEntries,
      date,
      durationMinutes,
      allocationMode,
      manualAllocationsArray,
      matchOrder,
      state.editing?.id,
    );
  }, [state, overtimeEntries, leaveEntries, date, durationMinutes, allocationMode, manualAllocationsArray, matchOrder]);

  if (!state.open) return null;

  const isOvertime = state.kind === 'overtime';
  const isEditing = Boolean(state.editing);

  const halfDayMinutes = Math.max(60, Math.round(workdayMinutes / 2));
  const quickPresets = isOvertime
    ? [
        { label: '30m', minutes: 30 },
        { label: '45m', minutes: 45 },
        { label: '1h', minutes: 60 },
        { label: '1h 30m', minutes: 90 },
        { label: '2h', minutes: 120 },
        { label: '4h', minutes: 240 },
        { label: 'Full day', minutes: workdayMinutes },
      ]
    : [
        { label: '30m', minutes: 30 },
        { label: '1h', minutes: 60 },
        { label: '2h', minutes: 120 },
        { label: 'Half day', minutes: halfDayMinutes },
        { label: 'Full day', minutes: workdayMinutes },
      ];

  const toggleManualPick = (ot: EnrichedOvertimeEntry) => {
    setManualPicks((prev) => {
      const next = { ...prev };
      if (next[ot.id]) {
        delete next[ot.id];
      } else {
        const currentSelected = Object.values(next).reduce((s, v) => s + v, 0);
        const stillNeeded = Math.max(0, durationMinutes - currentSelected);
        const suggested = Math.min(ot.remainingMinutes, stillNeeded > 0 ? stillNeeded : ot.remainingMinutes);
        if (Object.keys(next).length < SCHEMA_LIMITS.MANUAL_ALLOCATIONS_MAX) {
          next[ot.id] = suggested;
        }
      }
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (durationMinutes < 1 || durationMinutes > 1440) {
      setError('Enter a duration between 1 minute and 24 hours.');
      return;
    }

    setSaving(true);
    try {
      if (isOvertime) {
        await onSaveOvertime(
          {
            date,
            durationMinutes,
            startTime,
            endTime,
            note,
          },
          state.editing?.id,
        );
      } else {
        await onSaveLeave(
          {
            date,
            durationMinutes,
            note,
            allocationMode,
            manualAllocations: allocationMode === 'manual' ? manualAllocationsArray : [],
          },
          state.editing?.id,
        );
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save entry.');
      setSaving(false);
    }
  };

  const title = isOvertime
    ? isEditing
      ? 'Edit overtime'
      : 'Log overtime'
    : isEditing
      ? 'Edit leave'
      : 'Take leave';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="entry-modal-title"
    >
      <div
        className="w-full sm:max-w-xl bg-white border border-sky-200 sm:rounded-xl rounded-t-xl max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-sky-200 flex items-center justify-between shrink-0">
          <div>
            <h2 id="entry-modal-title" className="text-lg font-semibold text-slate-900">
              {title}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {isOvertime
                ? 'Add extra work time to your available leave bank.'
                : 'Deduct time off and see which overtime dates cover it.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-6 py-5 space-y-5 flex-1">
          {/* Date */}
          <div>
            <label htmlFor="entry-date" className="block text-sm font-medium text-slate-700 mb-1.5">
              {isOvertime ? 'Date worked' : 'Leave date'}
            </label>
            <input
              id="entry-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600/20 focus:border-sky-600"
            />
          </div>

          {/* Quick Duration Buttons */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-sm font-medium text-slate-700">Duration</span>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                Selected: {formatDuration(durationMinutes)} ({durationMinutes} min)
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {quickPresets.map((preset) => {
                const active = durationMinutes === preset.minutes;
                return (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => applyDuration(preset.minutes)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-sky-600 text-white border-sky-600'
                        : 'bg-white text-slate-700 border-sky-200 hover:bg-slate-50 hover:border-slate-300'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>

            {/* Custom hours & minutes */}
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="entry-hours" className="block text-xs text-slate-500 mb-1">
                  Hours
                </label>
                <input
                  id="entry-hours"
                  type="number"
                  min={0}
                  max={24}
                  value={customHours}
                  onChange={(e) => handleHoursMinsChange(Number(e.target.value), customMins)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600/20 focus:border-sky-600"
                />
              </div>
              <div>
                <label htmlFor="entry-mins" className="block text-xs text-slate-500 mb-1">
                  Minutes
                </label>
                <input
                  id="entry-mins"
                  type="number"
                  min={0}
                  max={59}
                  value={customMins}
                  onChange={(e) => handleHoursMinsChange(customHours, Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600/20 focus:border-sky-600"
                />
              </div>
            </div>
          </div>

          {/* Optional Time Window for Overtime */}
          {isOvertime && (
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-sm font-medium text-slate-700">Time window</span>
                <span className="text-xs text-slate-500">Optional — auto-calculates duration</span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ot-start" className="block text-xs text-slate-500 mb-1">
                    Start time
                  </label>
                  <input
                    id="ot-start"
                    type="time"
                    value={startTime}
                    onChange={(e) => handleTimeWindowChange(e.target.value, endTime)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600/20 focus:border-sky-600"
                  />
                </div>
                <div>
                  <label htmlFor="ot-end" className="block text-xs text-slate-500 mb-1">
                    End time
                  </label>
                  <input
                    id="ot-end"
                    type="time"
                    value={endTime}
                    onChange={(e) => handleTimeWindowChange(startTime, e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600/20 focus:border-sky-600"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Note / Reason */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="entry-note" className="text-sm font-medium text-slate-700">
                {isOvertime ? 'What extra work did you do?' : 'Reason for leave'}
              </label>
              <span className="text-xs text-slate-400 font-mono tabular-nums">
                {note.length}/{SCHEMA_LIMITS.NOTE_MAX_LENGTH}
              </span>
            </div>
            <input
              id="entry-note"
              type="text"
              maxLength={SCHEMA_LIMITS.NOTE_MAX_LENGTH}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                isOvertime
                  ? 'e.g. Stayed late for client deployment'
                  : 'e.g. Took morning off using extra hours'
              }
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600/20 focus:border-sky-600"
            />
          </div>

          {/* LIVE Overtime-to-Leave Matching Preview (The Hero Feature!) */}
          {!isOvertime && leavePreview && (
            <div className="bg-slate-50 border border-sky-200 rounded-xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-sm font-semibold text-slate-900">
                  Covered by overtime
                </span>
                <div className="inline-flex items-center p-0.5 bg-slate-200/80 rounded-lg self-start">
                  <button
                    type="button"
                    onClick={() => setAllocationMode('auto')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      allocationMode === 'auto'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Auto ({matchOrder === 'fifo' ? 'oldest first' : 'newest first'})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAllocationMode('manual')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      allocationMode === 'manual'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Pick dates
                  </button>
                </div>
              </div>

              {allocationMode === 'manual' && (
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {leavePreview.availablePoolBeforeLeave.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      No unused overtime entries are available to pick from.
                    </p>
                  ) : (
                    leavePreview.availablePoolBeforeLeave.map((ot) => {
                      const pickedMins = manualPicks[ot.id] ?? 0;
                      const isPicked = pickedMins > 0;
                      return (
                        <div
                          key={ot.id}
                          className={`flex items-center justify-between gap-3 px-3 py-2 rounded-lg border text-xs transition-colors ${
                            isPicked
                              ? 'bg-white border-sky-600'
                              : 'bg-white border-sky-200 hover:border-slate-300'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => toggleManualPick(ot)}
                            className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
                          >
                            <span
                              className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                                isPicked
                                  ? 'bg-sky-600 border-sky-600 text-white'
                                  : 'border-slate-300 bg-white'
                              }`}
                            >
                              {isPicked && <Check className="w-3 h-3" />}
                            </span>
                            <span className="font-mono tabular-nums text-slate-900 shrink-0">
                              {formatDateShort(ot.date)}
                            </span>
                            <span className="text-slate-500 truncate">
                              {ot.note || 'Extra work'}
                            </span>
                          </button>

                          <div className="flex items-center gap-2 shrink-0">
                            {isPicked ? (
                              <input
                                type="number"
                                min={1}
                                max={ot.remainingMinutes}
                                value={pickedMins}
                                onChange={(e) => {
                                  const v = Math.max(
                                    1,
                                    Math.min(ot.remainingMinutes, Math.round(Number(e.target.value) || 0)),
                                  );
                                  setManualPicks((prev) => ({ ...prev, [ot.id]: v }));
                                }}
                                aria-label={`Minutes to use from ${ot.date}`}
                                className="w-16 px-2 py-0.5 text-right font-mono tabular-nums border border-slate-300 rounded"
                              />
                            ) : (
                              <span className="font-mono tabular-nums text-slate-600">
                                {formatDuration(ot.remainingMinutes)} left
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}

              {/* Resulting breakdown */}
              <div className="pt-2 border-t border-slate-200 space-y-1.5">
                {leavePreview.sources.length === 0 ? (
                  <p className="text-xs text-slate-600">
                    No available overtime matches yet. This leave will be recorded as uncovered until you add overtime.
                  </p>
                ) : (
                  leavePreview.sources.map((src) => (
                    <div
                      key={`${src.overtimeId}-${src.isManual ? 'm' : 'a'}`}
                      className="flex items-center justify-between text-xs gap-2"
                    >
                      <div className="min-w-0 truncate text-slate-700">
                        <span className="font-mono tabular-nums font-medium text-slate-900">
                          {formatDateShort(src.overtimeDate)}
                        </span>
                        {src.overtimeStartTime && src.overtimeEndTime && (
                          <span className="text-slate-500 font-mono">
                            {' '}· {src.overtimeStartTime}–{src.overtimeEndTime}
                          </span>
                        )}
                        {src.overtimeNote && (
                          <span className="text-slate-500"> · {src.overtimeNote}</span>
                        )}
                      </div>
                      <span className="font-mono tabular-nums font-medium text-sky-700 whitespace-nowrap shrink-0">
                        -{formatDuration(src.minutesUsed)}
                      </span>
                    </div>
                  ))
                )}

                <div className="pt-2 border-t border-slate-200/80 flex items-center justify-between text-xs">
                  <span className="text-slate-600">
                    Matched from overtime
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {formatDuration(leavePreview.coveredMinutes)} / {formatDuration(durationMinutes)}
                  </span>
                </div>

                {leavePreview.uncoveredMinutes > 0 && (
                  <div className="flex items-start gap-2 text-xs text-amber-800 pt-1">
                    <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                    <span>
                      {formatDuration(leavePreview.uncoveredMinutes)} exceeds your current overtime bank and will appear as uncovered balance until earned.
                    </span>
                  </div>
                )}
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5" role="alert">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
            >
              {saving
                ? 'Saving...'
                : isEditing
                  ? 'Save changes'
                  : isOvertime
                    ? 'Save overtime'
                    : 'Save leave'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
