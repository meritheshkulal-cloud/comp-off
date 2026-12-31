import { useMemo, useState } from 'react';
import { Plus, Search } from 'lucide-react';
import { formatDateShort, formatDuration } from '@/src/lib/ledger';
import type { EnrichedOvertimeEntry, OvertimeStatus } from '@/src/types/timebank';

interface OvertimeViewProps {
  entries: EnrichedOvertimeEntry[];
  loading: boolean;
  onAddOvertime: (minutes?: number) => void;
  onSelectOvertime: (entry: EnrichedOvertimeEntry) => void;
}

type StatusFilter = 'all' | OvertimeStatus;

export function OvertimeView({
  entries,
  loading,
  onAddOvertime,
  onSelectOvertime,
}: OvertimeViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((ot) => {
      if (statusFilter !== 'all' && ot.status !== statusFilter) return false;
      if (!q) return true;
      return (
        ot.date.toLowerCase().includes(q) ||
        formatDateShort(ot.date).toLowerCase().includes(q) ||
        ot.note.toLowerCase().includes(q) ||
        ot.usedByLeaves.some((l) => l.leaveDate.includes(q) || l.leaveNote.toLowerCase().includes(q))
      );
    });
  }, [entries, search, statusFilter]);

  const totalFilteredMinutes = useMemo(
    () => filtered.reduce((sum, e) => sum + e.durationMinutes, 0),
    [filtered],
  );
  const remainingFilteredMinutes = useMemo(
    () => filtered.reduce((sum, e) => sum + e.remainingMinutes, 0),
    [filtered],
  );

  const filterTabs: { id: StatusFilter; label: string; count: number }[] = [
    { id: 'all', label: 'All', count: entries.length },
    { id: 'available', label: 'Available', count: entries.filter((e) => e.status === 'available').length },
    { id: 'partial', label: 'Partial', count: entries.filter((e) => e.status === 'partial').length },
    { id: 'redeemed', label: 'Redeemed', count: entries.filter((e) => e.status === 'redeemed').length },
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
              placeholder="Search date or note..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
            />
          </div>
          <button
            type="button"
            onClick={() => onAddOvertime()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer no-print"
          >
            <Plus className="w-4 h-4" />
            Log overtime
          </button>
        </div>
      </div>

      {/* Table Container */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-11 bg-slate-100 rounded animate-pulse" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-medium text-slate-800">
              {entries.length === 0 ? 'No overtime entries yet' : 'No matching overtime entries'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {entries.length === 0
                ? 'Log extra minutes worked so you can redeem them later as leave.'
                : 'Try adjusting your search or filter.'}
            </p>
            {entries.length === 0 && (
              <button
                type="button"
                onClick={() => onAddOvertime(30)}
                className="mt-4 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
              >
                Log first overtime
              </button>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                    <th className="py-3 px-5 whitespace-nowrap">Date</th>
                    <th className="py-3 px-4 whitespace-nowrap">Work note</th>
                    <th className="py-3 px-4 whitespace-nowrap">Used on leave</th>
                    <th className="py-3 px-4 whitespace-nowrap">Status</th>
                    <th className="py-3 px-4 text-right whitespace-nowrap">Earned</th>
                    <th className="py-3 px-5 text-right whitespace-nowrap">Remaining</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filtered.map((ot) => {
                    const statusLabel =
                      ot.status === 'available'
                        ? 'Available'
                        : ot.status === 'partial'
                          ? 'Partial'
                          : 'Redeemed';
                    const statusColor =
                      ot.status === 'available'
                        ? 'text-teal-800'
                        : ot.status === 'partial'
                          ? 'text-amber-700'
                          : 'text-slate-500';
                    const remainPct = (ot.remainingMinutes / ot.durationMinutes) * 100;

                    return (
                      <tr
                        key={ot.id}
                        onClick={() => onSelectOvertime(ot)}
                        className="hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 px-5 whitespace-nowrap align-top">
                          <div className="font-mono text-sm font-medium tabular-nums text-slate-900">
                            {formatDateShort(ot.date)}
                          </div>
                          {(ot.startTime || ot.endTime) && (
                            <div className="text-xs font-mono tabular-nums text-slate-500 mt-0.5">
                              {ot.startTime || '--:--'}–{ot.endTime || '--:--'}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 align-top max-w-[260px]">
                          <p className="text-slate-800 truncate">
                            {ot.note || 'Extra work'}
                          </p>
                          <div className="mt-1.5 h-1.5 w-24 bg-slate-100 rounded-sm overflow-hidden">
                            <div
                              className="h-full bg-teal-700 rounded-sm"
                              style={{ width: `${remainPct}%` }}
                            />
                          </div>
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          {ot.usedByLeaves.length === 0 ? (
                            <span className="text-xs text-slate-400">Not used yet</span>
                          ) : (
                            <div className="text-xs text-slate-600 flex flex-wrap gap-x-2 gap-y-0.5">
                              {ot.usedByLeaves.map((link, idx) => (
                                <span key={`${link.leaveId}-${idx}`} className="font-mono tabular-nums whitespace-nowrap">
                                  {idx > 0 && <span className="text-slate-300 mr-2">·</span>}
                                  {formatDateShort(link.leaveDate)} (-{formatDuration(link.minutes)})
                                </span>
                              ))}
                            </div>
                          )}
                        </td>
                        <td className={`py-3.5 px-4 whitespace-nowrap align-top text-xs font-medium ${statusColor}`}>
                          {statusLabel}
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap align-top font-mono font-medium tabular-nums text-teal-800">
                          +{formatDuration(ot.durationMinutes)}
                        </td>
                        <td className="py-3.5 px-5 text-right whitespace-nowrap align-top font-mono font-semibold tabular-nums text-slate-900">
                          {formatDuration(ot.remainingMinutes)}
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
                {filtered.length === 1 ? 'entry' : 'entries'}
              </span>
              <div className="flex items-center gap-4 font-mono tabular-nums">
                <span>
                  Earned: <strong className="text-teal-800">+{formatDuration(totalFilteredMinutes)}</strong>
                </span>
                <span>
                  Remaining: <strong className="text-slate-900">{formatDuration(remainingFilteredMinutes)}</strong>
                </span>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
