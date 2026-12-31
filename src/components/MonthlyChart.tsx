import { formatDuration } from '@/src/lib/ledger';
import type { MonthlyBucket } from '@/src/types/timebank';

interface MonthlyChartProps {
  buckets: MonthlyBucket[];
}

export function MonthlyChart({ buckets }: MonthlyChartProps) {
  if (buckets.length === 0) {
    return (
      <div className="py-10 text-center text-sm text-slate-500">
        Monthly totals will appear after your first overtime or leave entry.
      </div>
    );
  }

  const maxMinutes = Math.max(
    60,
    ...buckets.map((b) => Math.max(b.overtimeMinutes, b.leaveMinutes)),
  );
  // Round top gridline up to a clean hour multiple
  const scaleMax = Math.ceil(maxMinutes / 60) * 60;

  return (
    <div>
      <div className="flex items-center justify-end gap-5 text-xs text-slate-600 mb-4">
        <span className="inline-flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-sm bg-teal-700" aria-hidden="true" />
          Overtime earned
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-sm bg-slate-400" aria-hidden="true" />
          Leave taken
        </span>
      </div>

      <div className="grid gap-3">
        {buckets.map((bucket) => {
          const otPct = Math.max(0, Math.min(100, (bucket.overtimeMinutes / scaleMax) * 100));
          const lvPct = Math.max(0, Math.min(100, (bucket.leaveMinutes / scaleMax) * 100));
          const net = bucket.overtimeMinutes - bucket.leaveMinutes;

          return (
            <div key={bucket.monthKey} className="grid grid-cols-12 items-center gap-3">
              <div className="col-span-3 sm:col-span-2 text-xs font-medium text-slate-700 whitespace-nowrap">
                {bucket.label}
              </div>

              <div className="col-span-6 sm:col-span-7 space-y-1.5">
                <div className="h-2.5 w-full bg-slate-100 rounded-sm overflow-hidden">
                  <div
                    className="h-full bg-teal-700 rounded-sm transition-transform origin-left duration-200"
                    style={{ width: `${otPct}%` }}
                    title={`Overtime: ${formatDuration(bucket.overtimeMinutes)}`}
                  />
                </div>
                <div className="h-2.5 w-full bg-slate-100 rounded-sm overflow-hidden">
                  <div
                    className="h-full bg-slate-400 rounded-sm transition-transform origin-left duration-200"
                    style={{ width: `${lvPct}%` }}
                    title={`Leave: ${formatDuration(bucket.leaveMinutes)}`}
                  />
                </div>
              </div>

              <div className="col-span-3 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                <div className="text-teal-800">+{formatDuration(bucket.overtimeMinutes)}</div>
                <div className="text-slate-500">
                  -{formatDuration(bucket.leaveMinutes)}
                  <span className="hidden sm:inline text-slate-400">
                    {' · '}
                    {net >= 0 ? '+' : ''}
                    {formatDuration(net)}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
