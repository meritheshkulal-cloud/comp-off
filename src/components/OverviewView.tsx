import { ArrowRight, Plus, CalendarMinus, AlertCircle } from 'lucide-react';
import { MonthlyChart } from '@/src/components/MonthlyChart';
import { formatDateShort, formatDays, formatDuration } from '@/src/lib/ledger';
import type {
  ActiveView,
  ComputedLedger,
  EnrichedLeaveEntry,
  EnrichedOvertimeEntry,
  UserPreferences,
} from '@/src/types/timebank';

interface OverviewViewProps {
  ledger: ComputedLedger;
  preferences: UserPreferences;
  loading: boolean;
  onQuickOvertime: (minutes?: number) => void;
  onOpenLeave: (minutes?: number) => void;
  onSelectLeave: (entry: EnrichedLeaveEntry) => void;
  onSelectOvertime: (entry: EnrichedOvertimeEntry) => void;
  onNavigate: (view: ActiveView) => void;
}

export function OverviewView({
  ledger,
  preferences,
  loading,
  onQuickOvertime,
  onOpenLeave,
  onSelectLeave,
  onSelectOvertime,
  onNavigate,
}: OverviewViewProps) {
  const { summary, overtimeWithUsage, leavesWithSources } = ledger;
  const isNegative = summary.availableMinutes < 0;
  const hasAnyData = summary.totalOvertimeCount > 0 || summary.totalLeaveCount > 0;

  const recentLeaves = leavesWithSources.slice(0, 5);
  const availablePool = overtimeWithUsage
    .filter((ot) => ot.remainingMinutes > 0)
    .slice(0, 6);

  const usedSharePct =
    summary.totalOvertimeMinutes > 0
      ? Math.min(100, (summary.totalLeaveMinutes / summary.totalOvertimeMinutes) * 100)
      : 0;

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-44 bg-white border border-slate-200 rounded-xl animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
          <div className="lg:col-span-5 h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Hero Balance Card */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div>
            <p className="text-sm font-medium text-slate-500">Available leave balance</p>
            <div className="mt-2 flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <span
                className={`text-4xl sm:text-5xl font-mono font-semibold tracking-tight tabular-nums ${
                  isNegative ? 'text-red-700' : 'text-slate-900'
                }`}
              >
                {formatDuration(summary.availableMinutes)}
              </span>
              <span className="text-sm text-slate-500 font-mono tabular-nums">
                {summary.availableMinutes} min · {formatDays(summary.availableMinutes, preferences.workdayMinutes)}
              </span>
            </div>
            {isNegative && (
              <div className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-red-700">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>
                  Deficit of {formatDuration(Math.abs(summary.availableMinutes))} — log extra work to balance your leave.
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={() => onQuickOvertime(30)}
              className="px-3.5 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              +30m overtime
            </button>
            <button
              type="button"
              onClick={() => onQuickOvertime(60)}
              className="px-3.5 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              +1h overtime
            </button>
            <button
              type="button"
              onClick={() => onQuickOvertime()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Log overtime
            </button>
            <button
              type="button"
              onClick={() => onOpenLeave()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <CalendarMinus className="w-3.5 h-3.5" />
              Take leave
            </button>
          </div>
        </div>

        {/* Clean earned vs used breakdown bar */}
        <div className="mt-7 pt-6 border-t border-slate-100 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
          <div className="md:col-span-5 grid grid-cols-3 gap-4">
            <div>
              <p className="text-xs text-slate-500">Total earned</p>
              <p className="mt-1 text-base font-mono font-semibold tabular-nums text-teal-800">
                +{formatDuration(summary.totalOvertimeMinutes)}
              </p>
              <p className="text-xs text-slate-400 tabular-nums">
                {summary.totalOvertimeCount} {summary.totalOvertimeCount === 1 ? 'entry' : 'entries'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Total taken</p>
              <p className="mt-1 text-base font-mono font-semibold tabular-nums text-slate-900">
                -{formatDuration(summary.totalLeaveMinutes)}
              </p>
              <p className="text-xs text-slate-400 tabular-nums">
                {summary.totalLeaveCount} {summary.totalLeaveCount === 1 ? 'leave' : 'leaves'}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Match order</p>
              <p className="mt-1 text-base font-semibold text-slate-900">
                {preferences.matchOrder === 'fifo' ? 'Oldest first' : 'Newest first'}
              </p>
              <p className="text-xs text-slate-400 tabular-nums">
                {Math.round(preferences.workdayMinutes / 60)}h = 1 day
              </p>
            </div>
          </div>

          <div className="md:col-span-7">
            <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
              <span>Overtime redeemed as leave</span>
              <span className="font-mono tabular-nums">
                {summary.totalOvertimeMinutes > 0
                  ? `${Math.round(usedSharePct)}% used`
                  : '0% used'}
              </span>
            </div>
            <div className="h-2.5 w-full bg-slate-100 rounded-sm overflow-hidden">
              <div
                className={`h-full rounded-sm transition-transform origin-left duration-200 ${
                  isNegative ? 'bg-red-600' : 'bg-teal-700'
                }`}
                style={{ width: `${usedSharePct}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {!hasAnyData ? (
        <section className="bg-white border border-slate-200 rounded-xl px-6 py-14 text-center">
          <h2 className="text-lg font-semibold text-slate-900">Start your overtime bank</h2>
          <p className="mt-2 text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
            Log your first 30 minutes or 1 hour of extra work. Whenever you take leave later, TimeBank will automatically link it back to the exact days you earned that time.
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => onQuickOvertime(30)}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
            >
              Log first overtime
            </button>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              Settings &amp; import
            </button>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Primary Column: Leave Taken & Exact Overtime Sources */}
          <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Leave &amp; matched overtime dates
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Every leave shows the exact overtime sessions that covered it.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('leave')}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap shrink-0 cursor-pointer"
              >
                View all
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {recentLeaves.length === 0 ? (
              <div className="px-6 py-12 text-center">
                <p className="text-sm text-slate-600">No leave taken yet.</p>
                <p className="text-xs text-slate-500 mt-1">
                  You have{' '}
                  <span className="font-mono tabular-nums font-semibold text-teal-800">
                    {formatDuration(summary.availableMinutes)}
                  </span>{' '}
                  saved and ready to redeem.
                </p>
                <button
                  type="button"
                  onClick={() => onOpenLeave()}
                  className="mt-4 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
                >
                  Take leave
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentLeaves.map((lv) => (
                  <button
                    key={lv.id}
                    type="button"
                    onClick={() => onSelectLeave(lv)}
                    className="w-full px-6 py-4 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className="font-mono text-sm font-semibold tabular-nums text-slate-900">
                            {formatDateShort(lv.date)}
                          </span>
                          <span aria-hidden="true" className="text-slate-300">·</span>
                          <span className="text-sm font-medium text-slate-800 truncate">
                            {lv.note || 'Leave taken'}
                          </span>
                        </div>
                        <div className="mt-1.5 text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className="text-slate-500">From overtime:</span>
                          {lv.sources.length === 0 ? (
                            <span className="text-amber-700 font-medium">Uncovered (no overtime matched)</span>
                          ) : (
                            lv.sources.map((src, idx) => (
                              <span key={`${src.overtimeId}-${idx}`} className="inline-flex items-center gap-1.5">
                                {idx > 0 && <span aria-hidden="true" className="text-slate-300">·</span>}
                                <span className="font-mono tabular-nums text-teal-800 font-medium">
                                  {formatDateShort(src.overtimeDate)} ({formatDuration(src.minutesUsed)})
                                </span>
                              </span>
                            ))
                          )}
                          {lv.uncoveredMinutes > 0 && lv.sources.length > 0 && (
                            <>
                              <span aria-hidden="true" className="text-slate-300">·</span>
                              <span className="font-mono tabular-nums text-red-700 font-medium">
                                {formatDuration(lv.uncoveredMinutes)} uncovered
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-mono text-sm font-semibold tabular-nums text-slate-900">
                          -{formatDuration(lv.durationMinutes)}
                        </span>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {lv.status === 'covered'
                            ? 'Covered'
                            : lv.status === 'partial'
                              ? 'Partial'
                              : 'Uncovered'}
                        </p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Secondary Column: Available Overtime Pool + Monthly Summary */}
          <div className="lg:col-span-5 space-y-6">
            <section className="bg-white border border-slate-200 rounded-xl">
              <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
                <h2 className="text-base font-semibold text-slate-900">Available overtime pool</h2>
                <button
                  type="button"
                  onClick={() => onNavigate('overtime')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-900 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  View all
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {availablePool.length === 0 ? (
                <div className="px-6 py-8 text-center text-sm text-slate-500">
                  All overtime hours have been redeemed.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {availablePool.map((ot) => {
                    const remainPct = Math.max(0, Math.min(100, (ot.remainingMinutes / ot.durationMinutes) * 100));
                    return (
                      <button
                        key={ot.id}
                        type="button"
                        onClick={() => onSelectOvertime(ot)}
                        className="w-full px-6 py-3.5 text-left hover:bg-slate-50 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <span className="font-mono text-xs font-semibold tabular-nums text-slate-900">
                              {formatDateShort(ot.date)}
                            </span>
                            <span className="text-xs text-slate-500 ml-2 truncate">
                              {ot.note || 'Extra work'}
                            </span>
                          </div>
                          <span className="font-mono text-xs font-semibold tabular-nums text-teal-800 whitespace-nowrap shrink-0">
                            {formatDuration(ot.remainingMinutes)} left
                          </span>
                        </div>
                        <div className="mt-2 h-1.5 w-full bg-slate-100 rounded-sm overflow-hidden">
                          <div
                            className="h-full bg-teal-700 rounded-sm"
                            style={{ width: `${remainPct}%` }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="text-base font-semibold text-slate-900 mb-4">Monthly summary</h2>
              <MonthlyChart buckets={summary.monthlySeries} />
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
