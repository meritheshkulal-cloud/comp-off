import { useMemo, useState } from 'react';
import { CalendarMinus, Search } from 'lucide-react';
import { formatDateShort, formatDuration } from '@/src/lib/ledger';
import type { EnrichedLeaveEntry, LeaveStatus } from '@/src/types/timebank';

interface LeaveViewProps {
  entries: EnrichedLeaveEntry[];
  loading: boolean;
  onTakeLeave: (minutes?: number) => void;
  onSelectLeave: (entry: EnrichedLeaveEntry) => void;
}

type StatusFilter = 'all' | LeaveStatus;

export function LeaveView({
  entries,
  loading,
  onTakeLeave,
  onSelectLeave,
}: LeaveViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((lv) => {
      if (statusFilter !== 'all' && lv.status !== statusFilter) return false;
      if (!q) return true;
      return (
        lv.date.toLowerCase().includes(q) ||
        formatDateShort(lv.date).toLowerCase().includes(q) ||
        lv.note.toLowerCase().includes(q) ||
        lv.sources.some(
          (s) =>
            s.overtimeDate.includes(q) ||
            formatDateShort(s.overtimeDate).toLowerCase().includes(q) ||
            s.overtimeNote.toLowerCase().includes(q),
        )
      );
    });
  }, [entries, search, statusFilter]);

  const totalTakenMinutes = useMemo(
    () => filtered.reduce((sum, e) => sum + e.durationMinutes, 0),
    [filtered],
  );
  const totalCoveredMinutes = useMemo(
    () => filtered.reduce((sum, e) => sum + e.coveredMinutes, 0),
    [filtered],
  );

  const filterTabs: { id: StatusFilter; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: entries.length },
    { id: 'covered', label: 'Covered', count: entries.filter((e) => e.status === 'covered').length },
    { id: 'partial', label: 'Partial', count: entries.filter((e) => e.status === 'partial').length },
    { id: 'uncovered', label: 'Uncovered', count: entries.filter((e) => e.status === 'uncovered').length },
  ];

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
          {filterTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
              <span className="ml-1.5 font-mono tabular-nums text-slate-400">{tab.count}</span>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative flex-1 md:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search leave or OT date..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>
          <button
            type="button"
            onClick={() => onTakeLeave()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer no-print"
          >
            <CalendarMinus className="w-4 h-4" />
            Take leave
          </button>
        </div>
      </div>

      {/* Table Container */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-slate-800">
              {entries.length === 0 ? 'No leave records yet' : 'No matching leave records'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {entries.length === 0
                ? 'When you redeem extra work as time off, each leave will display the exact overtime dates used.'
                : 'Try adjusting your search or filter.'}
            </p>
            {entries.length === 0 && (
              <button
                type="button"
                onClick={() => onTakeLeave()}
                className="mt-4 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
              >
                Take leave
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 px-5 whitespace-nowrap">Leave date</th>
                    <th className="py-3 px-4 whitespace-nowrap">Reason</th>
                    <th className="py-3 px-4 whitespace-nowrap">Overtime dates used</th>
                    <th className="py-3 px-4 whitespace-nowrap">Status</th>
                    <th className="py-3 px-5 text-right whitespace-nowrap">Time taken</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((lv) => {
                    const statusLabel =
                      lv.status === 'covered'
                        ? 'Covered'
                        : lv.status === 'partial'
                          ? 'Partial'
                          : 'Uncovered';
                    const statusColor =
                      lv.status === 'covered'
                        ? 'text-teal-800'
                        : lv.status === 'partial'
                          ? 'text-amber-700'
                          : 'text-red-700';

                    return (
                      <tr
                        key={lv.id}
                        onClick={() => onSelectLeave(lv)}
                        className="hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 px-5 whitespace-nowrap align-top">
                          <div className="font-mono text-sm font-medium tabular-nums text-slate-900">
                            {formatDateShort(lv.date)}
                          </div>
                          <div className="text-xs text-slate-400 mt-0.5">
                            {lv.allocationMode === 'manual' ? 'Manual link' : 'Auto-matched'}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 align-top max-w-[220px]">
                          <p className="text-slate-800 truncate">{lv.note || 'Leave taken'}</p>
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          {lv.sources.length === 0 ? (
                            <span className="text-xs text-red-700">
                              No overtime matched yet
                            </span>
                          ) : (
                            <div className="space-y-1">
                              {lv.sources.map((src, idx) => (
                                <div key={`${src.overtimeId}-${idx}`} className="text-xs flex flex-wrap items-center gap-x-2">
                                  <span className="font-mono tabular-nums font-medium text-teal-800 whitespace-nowrap">
                                    {formatDateShort(src.overtimeDate)} (+{formatDuration(src.minutesUsed)})
                                  </span>
                                  {src.overtimeNote && (
                                    <span className="text-slate-500 truncate max-w-[200px]">
                                      · {src.overtimeNote}
                                    </span>
                                  )}
                                </div>
                              ))}
                              {lv.uncoveredMinutes > 0 && (
                                <div className="text-xs font-mono tabular-nums text-amber-700">
                                  {formatDuration(lv.uncoveredMinutes)} awaiting overtime
                                </div>
                              )}
                            </div>
                          )}
                        </td>
                        <td className={`py-3.5 px-4 whitespace-nowrap align-top text-xs font-medium ${statusColor}`}>
                          {statusLabel}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap align-top">
                          <span className="font-mono font-semibold tabular-nums text-slate-900">
                            -{formatDuration(lv.durationMinutes)}
                          </span>
                          <div className="text-xs font-mono tabular-nums text-slate-400 mt-0.5">
                            {lv.durationMinutes} min
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50/70 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <span>
                Showing <span className="font-mono tabular-nums font-medium">{filtered.length}</span>{' '}
                {filtered.length === 1 ? 'leave' : 'leaves'}
              </span>
              <div className="flex items-center gap-4 font-mono tabular-nums">
                <span>
                  Taken: <strong className="text-slate-900">-{formatDuration(totalTakenMinutes)}</strong>
                </span>
                <span>
                  Matched: <strong className="text-teal-800">{formatDuration(totalCoveredMinutes)}</strong>
                </span>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
