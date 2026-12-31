import { useEffect, useState } from 'react';
import { X, ArrowRight, Pencil, Trash2 } from 'lucide-react';
import { formatDateFull, formatDateShort, formatDuration } from '@/src/lib/ledger';
import type { EnrichedLeaveEntry, EnrichedOvertimeEntry } from '@/src/types/timebank';

export type TraceSelection =
  | { kind: 'leave'; entry: EnrichedLeaveEntry }
  | { kind: 'overtime'; entry: EnrichedOvertimeEntry }
  | null;

interface TraceDrawerProps {
  selection: TraceSelection;
  onClose: () => void;
  onEditOvertime: (entry: EnrichedOvertimeEntry) => void;
  onEditLeave: (entry: EnrichedLeaveEntry) => void;
  onDeleteOvertime: (id: string) => Promise<void>;
  onDeleteLeave: (id: string) => Promise<void>;
  onSelectOvertimeById: (id: string) => void;
  onSelectLeaveById: (id: string) => void;
}

export function TraceDrawer({
  selection,
  onClose,
  onEditOvertime,
  onEditLeave,
  onDeleteOvertime,
  onDeleteLeave,
  onSelectOvertimeById,
  onSelectLeaveById,
}: TraceDrawerProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setConfirmDelete(false);
    setDeleting(false);
  }, [selection]);

  useEffect(() => {
    if (!selection) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selection, onClose]);

  if (!selection) return null;

  const isLeave = selection.kind === 'leave';
  const entry = selection.entry;

  const handleConfirmDelete = async () => {
    setDeleting(true);
    try {
      if (isLeave) {
        await onDeleteLeave(entry.id);
      } else {
        await onDeleteOvertime(entry.id);
      }
      onClose();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/30"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <aside
        className="w-full max-w-md bg-white border-l border-sky-200 h-full flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-sky-100 flex items-center justify-between">
          <div>
            <p className="text-xs text-sky-700 font-medium">
              {isLeave ? 'Leave record' : 'Overtime record'}
            </p>
            <h2 className="text-lg font-semibold text-slate-900 font-mono tabular-nums">
              {formatDateFull(entry.date)}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="p-2 text-slate-400 hover:text-sky-700 hover:bg-sky-50 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          <div className="flex items-baseline justify-between pb-5 border-b border-sky-100">
            <div>
              <p className="text-sm font-medium text-slate-900">
                {entry.note || (isLeave ? 'Leave taken' : 'Extra work logged')}
              </p>
              {!isLeave && (selection.entry.startTime || selection.entry.endTime) && (
                <p className="text-xs font-mono tabular-nums text-slate-500 mt-1">
                  {selection.entry.startTime || '--:--'} – {selection.entry.endTime || '--:--'}
                </p>
              )}
            </div>
            <div className="text-right shrink-0 ml-4">
              <p className={`text-2xl font-mono font-semibold tabular-nums ${isLeave ? 'text-slate-900' : 'text-sky-600'}`}>
                {isLeave ? '-' : '+'}
                {formatDuration(entry.durationMinutes)}
              </p>
              <p className="text-xs text-slate-500 tabular-nums">
                {entry.durationMinutes} min
              </p>
            </div>
          </div>

          {isLeave ? (
            <div className="space-y-4">
              <div className="flex items-baseline justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  Overtime dates that covered this leave
                </h3>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {formatDuration(selection.entry.coveredMinutes)} matched
                </span>
              </div>

              {selection.entry.sources.length === 0 ? (
                <p className="text-sm text-slate-500 py-4 border-y border-sky-100">
                  No overtime entries were available to cover this leave yet. Add extra work to balance it automatically.
                </p>
              ) : (
                <div className="divide-y divide-sky-100 border-y border-sky-100">
                  {selection.entry.sources.map((src) => (
                    <button
                      key={`${src.overtimeId}-${src.isManual ? 'm' : 'a'}`}
                      type="button"
                      onClick={() => onSelectOvertimeById(src.overtimeId)}
                      className="w-full py-3.5 text-left hover:bg-sky-50/70 px-2 -mx-2 rounded-lg transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-sm font-medium text-slate-900 min-w-0">
                          <span className="font-mono tabular-nums text-sky-700 whitespace-nowrap">
                            {formatDateShort(src.overtimeDate)}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                          <span className="font-mono tabular-nums whitespace-nowrap">
                            {formatDateShort(selection.entry.date)}
                          </span>
                        </div>
                        <span className="font-mono tabular-nums text-sm font-semibold text-sky-700 shrink-0">
                          {formatDuration(src.minutesUsed)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500">
                        {src.overtimeNote || 'Extra work'}
                        {' · '}
                        {src.daysHeld > 0
                          ? `Held ${src.daysHeld} ${src.daysHeld === 1 ? 'day' : 'days'}`
                          : src.daysHeld === 0
                            ? 'Same day'
                            : `${Math.abs(src.daysHeld)}d ahead`}
                        {' · '}
                        {src.isManual ? 'Manual link' : 'Auto-matched'}
                      </p>
                    </button>
                  ))}
                </div>
              )}

              {selection.entry.uncoveredMinutes > 0 && (
                <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                  <span className="font-semibold">Uncovered:</span>{' '}
                  <span className="font-mono tabular-nums">
                    {formatDuration(selection.entry.uncoveredMinutes)}
                  </span>{' '}
                  not yet backed by logged overtime.
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 py-3 border-b border-sky-100 text-xs">
                <div>
                  <span className="text-slate-500">Used on leave</span>
                  <p className="mt-1 text-base font-mono font-semibold tabular-nums text-slate-900">
                    {formatDuration(selection.entry.usedMinutes)}
                  </p>
                </div>
                <div>
                  <span className="text-slate-500">Still available</span>
                  <p className="mt-1 text-base font-mono font-semibold tabular-nums text-sky-600">
                    {formatDuration(selection.entry.remainingMinutes)}
                  </p>
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold text-slate-900 mb-3">
                  Leaves that used this overtime
                </h3>

                {selection.entry.usedByLeaves.length === 0 ? (
                  <p className="text-sm text-slate-500 py-4 border-y border-sky-100">
                    Unused — this entire {formatDuration(selection.entry.durationMinutes)} is ready for future leave.
                  </p>
                ) : (
                  <div className="divide-y divide-sky-100 border-y border-sky-100">
                    {selection.entry.usedByLeaves.map((link) => (
                      <button
                        key={`${link.leaveId}-${link.isManual ? 'm' : 'a'}`}
                        type="button"
                        onClick={() => onSelectLeaveById(link.leaveId)}
                        className="w-full py-3.5 text-left hover:bg-sky-50/70 px-2 -mx-2 rounded-lg transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="font-mono tabular-nums text-sm font-medium text-slate-900">
                            {formatDateShort(link.leaveDate)}
                          </span>
                          <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                            -{formatDuration(link.minutes)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {link.leaveNote || 'Leave taken'}
                          {' · '}
                          {link.daysHeld > 0
                            ? `Taken ${link.daysHeld} ${link.daysHeld === 1 ? 'day' : 'days'} later`
                            : link.daysHeld === 0
                              ? 'Same day'
                              : `${Math.abs(link.daysHeld)}d prior`}
                          {' · '}
                          {link.isManual ? 'Manual link' : 'Auto-matched'}
                        </p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-sky-100 bg-sky-50/40 flex items-center justify-between gap-3">
          {!confirmDelete ? (
            <>
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Delete
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  if (isLeave) onEditLeave(selection.entry);
                  else onEditOvertime(selection.entry);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors cursor-pointer"
              >
                <Pencil className="w-4 h-4" />
                Edit
              </button>
            </>
          ) : (
            <div className="w-full flex items-center justify-between gap-3">
              <span className="text-xs text-red-700 font-medium">
                Delete permanently?
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleConfirmDelete}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-red-700 hover:bg-red-800 disabled:opacity-60 rounded-lg cursor-pointer"
                >
                  {deleting ? 'Deleting...' : 'Confirm'}
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
