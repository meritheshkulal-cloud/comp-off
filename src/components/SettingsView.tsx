import { useEffect, useRef, useState } from 'react';
import { Download, Upload, Printer, Check, AlertCircle } from 'lucide-react';
import { buildCsvExport, downloadFile, todayIso } from '@/src/lib/ledger';
import type {
  ComputedLedger,
  LeaveEntry,
  MatchOrder,
  OvertimeEntry,
  OvertimeInput,
  UserPreferences,
} from '@/src/types/timebank';

interface SettingsViewProps {
  preferences: UserPreferences;
  ledger: ComputedLedger;
  overtimeEntries: OvertimeEntry[];
  leaveEntries: LeaveEntry[];
  userEmail: string | null;
  onSavePreferences: (prefs: UserPreferences) => Promise<void>;
  onImportBackup: (payload: {
    overtimeEntries: OvertimeInput[];
    leaveEntries: Array<{ date: string; durationMinutes: number; note: string }>;
  }) => Promise<{ addedOvertime: number; addedLeave: number }>;
  onLoadSampleEntries: () => Promise<void>;
}

export function SettingsView({
  preferences,
  ledger,
  overtimeEntries,
  leaveEntries,
  userEmail,
  onSavePreferences,
  onImportBackup,
  onLoadSampleEntries,
}: SettingsViewProps) {
  const [workdayHours, setWorkdayHours] = useState(
    String(Math.round((preferences.workdayMinutes / 60) * 100) / 100),
  );
  const [matchOrder, setMatchOrder] = useState<MatchOrder>(preferences.matchOrder);
  const [savingPrefs, setSavingPrefs] = useState(false);
  const [prefsMsg, setPrefsMsg] = useState<string | null>(null);
  const [dataMsg, setDataMsg] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [importing, setImporting] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setWorkdayHours(String(Math.round((preferences.workdayMinutes / 60) * 100) / 100));
    setMatchOrder(preferences.matchOrder);
  }, [preferences.workdayMinutes, preferences.matchOrder]);

  const handleSavePrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    setPrefsMsg(null);
    const hoursNum = Number(workdayHours);
    if (!Number.isFinite(hoursNum) || hoursNum < 1 || hoursNum > 24) {
      setPrefsMsg('Standard workday must be between 1 and 24 hours.');
      return;
    }
    setSavingPrefs(true);
    try {
      await onSavePreferences({
        workdayMinutes: Math.round(hoursNum * 60),
        matchOrder,
      });
      setPrefsMsg('Preferences saved.');
    } catch (err) {
      setPrefsMsg(err instanceof Error ? err.message : 'Failed to save settings.');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleExportCsv = () => {
    const csv = buildCsvExport(ledger);
    downloadFile(csv, `timebank-ledger-${todayIso()}.csv`, 'text/csv;charset=utf-8');
    setDataMsg({ kind: 'ok', text: 'CSV ledger downloaded.' });
  };

  const handleExportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      preferences,
      overtimeEntries: overtimeEntries.map((o) => ({
        date: o.date,
        durationMinutes: o.durationMinutes,
        startTime: o.startTime,
        endTime: o.endTime,
        note: o.note,
      })),
      leaveEntries: leaveEntries.map((l) => ({
        date: l.date,
        durationMinutes: l.durationMinutes,
        note: l.note,
      })),
    };
    downloadFile(
      JSON.stringify(payload, null, 2),
      `timebank-backup-${todayIso()}.json`,
      'application/json',
    );
    setDataMsg({ kind: 'ok', text: 'JSON backup downloaded.' });
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDataMsg(null);
    setImporting(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as {
        overtimeEntries?: unknown[];
        leaveEntries?: unknown[];
      };

      const rawOt = Array.isArray(parsed.overtimeEntries) ? parsed.overtimeEntries : [];
      const rawLv = Array.isArray(parsed.leaveEntries) ? parsed.leaveEntries : [];

      const otList: OvertimeInput[] = rawOt
        .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
        .map((x) => ({
          date: String(x.date ?? ''),
          durationMinutes: Number(x.durationMinutes ?? 0),
          startTime: String(x.startTime ?? ''),
          endTime: String(x.endTime ?? ''),
          note: String(x.note ?? ''),
        }));

      const lvList = rawLv
        .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === 'object'))
        .map((x) => ({
          date: String(x.date ?? ''),
          durationMinutes: Number(x.durationMinutes ?? 0),
          note: String(x.note ?? ''),
        }));

      const res = await onImportBackup({ overtimeEntries: otList, leaveEntries: lvList });
      setDataMsg({
        kind: 'ok',
        text: `Imported ${res.addedOvertime} overtime and ${res.addedLeave} leave entries.`,
      });
    } catch (err) {
      setDataMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Could not read that JSON backup file.',
      });
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleLoadSamples = async () => {
    setSeeding(true);
    setDataMsg(null);
    try {
      await onLoadSampleEntries();
      setDataMsg({ kind: 'ok', text: 'Sample overtime and leave entries added.' });
    } catch (err) {
      setDataMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Could not add sample entries.',
      });
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      {/* Ledger Preferences */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-base font-semibold text-slate-900">Ledger rules</h2>
        <p className="text-xs text-slate-500 mt-1">
          Configure how full days and automatic overtime matching behave across your tracker.
        </p>

        <form onSubmit={handleSavePrefs} className="mt-5 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label htmlFor="workday-hours" className="block text-sm font-medium text-slate-700 mb-1.5">
                Standard workday (hours)
              </label>
              <input
                id="workday-hours"
                type="number"
                step="0.5"
                min={1}
                max={24}
                value={workdayHours}
                onChange={(e) => setWorkdayHours(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              />
              <p className="text-xs text-slate-500 mt-1.5">
                Used to calculate &ldquo;Half day&rdquo;, &ldquo;Full day&rdquo;, and day equivalents.
              </p>
            </div>

            <div>
              <label htmlFor="match-order" className="block text-sm font-medium text-slate-700 mb-1.5">
                Automatic matching order
              </label>
              <select
                id="match-order"
                value={matchOrder}
                onChange={(e) => setMatchOrder(e.target.value === 'lifo' ? 'lifo' : 'fifo')}
                className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-700/20 focus:border-teal-700"
              >
                <option value="fifo">Oldest overtime first (FIFO)</option>
                <option value="lifo">Newest overtime first (LIFO)</option>
              </select>
              <p className="text-xs text-slate-500 mt-1.5">
                You can still pick exact overtime dates manually on any leave.
              </p>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 pt-2 border-t border-slate-100">
            <span className="text-xs text-slate-600">
              {prefsMsg ?? (userEmail ? `Synced to ${userEmail}` : '')}
            </span>
            <button
              type="submit"
              disabled={savingPrefs}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {savingPrefs ? 'Saving...' : 'Save preferences'}
            </button>
          </div>
        </form>
      </section>

      {/* Export, Backup & Print */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <h2 className="text-base font-semibold text-slate-900">Carry &amp; back up your data</h2>
        <p className="text-xs text-slate-500 mt-1">
          Your entries stay synced to your Google account automatically. Download a spreadsheet or JSON copy anytime.
        </p>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Export JSON
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            Print ledger
          </button>
        </div>

        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileSelected}
              className="hidden"
            />
            <button
              type="button"
              disabled={importing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              {importing ? 'Importing...' : 'Import JSON backup'}
            </button>

            {overtimeEntries.length === 0 && leaveEntries.length === 0 && (
              <button
                type="button"
                disabled={seeding}
                onClick={handleLoadSamples}
                className="px-3.5 py-2 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 hover:bg-teal-100 rounded-lg transition-colors cursor-pointer"
              >
                {seeding ? 'Adding...' : 'Add sample entries'}
              </button>
            )}
          </div>

          {dataMsg && (
            <div
              className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                dataMsg.kind === 'ok' ? 'text-teal-800' : 'text-red-700'
              }`}
            >
              {dataMsg.kind === 'ok' ? (
                <Check className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{dataMsg.text}</span>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
