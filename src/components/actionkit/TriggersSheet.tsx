import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { WorkflowPermissions, WorkflowTriggers } from '@/src/types/workflow';

interface TriggersSheetProps {
  open: boolean;
  triggers: WorkflowTriggers;
  permissions: WorkflowPermissions;
  cancelInProgress: boolean;
  onClose: () => void;
  onSave: (
    triggers: WorkflowTriggers,
    permissions: WorkflowPermissions,
    cancelInProgress: boolean,
  ) => void;
}

const CRON_PRESETS = [
  { label: 'Hourly', cron: '0 * * * *' },
  { label: 'Daily 00:00', cron: '0 0 * * *' },
  { label: 'Weekly Mon', cron: '0 9 * * 1' },
];

export function TriggersSheet({
  open,
  triggers,
  permissions,
  cancelInProgress,
  onClose,
  onSave,
}: TriggersSheetProps) {
  const [t, setT] = useState<WorkflowTriggers>(triggers);
  const [p, setP] = useState<WorkflowPermissions>(permissions);
  const [cancel, setCancel] = useState(cancelInProgress);
  const [pushBranchesText, setPushBranchesText] = useState('');
  const [pushPathsText, setPushPathsText] = useState('');
  const [prBranchesText, setPrBranchesText] = useState('');

  useEffect(() => {
    if (!open) return;
    setT(triggers);
    setP(permissions);
    setCancel(cancelInProgress);
    setPushBranchesText(triggers.push.branches.join(', '));
    setPushPathsText(triggers.push.paths.join(', '));
    setPrBranchesText(triggers.pullRequest.branches.join(', '));
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, triggers, permissions, cancelInProgress, onClose]);

  if (!open) return null;

  const parseList = (str: string) =>
    str
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(
      {
        ...t,
        push: {
          ...t.push,
          branches: parseList(pushBranchesText),
          paths: parseList(pushPathsText),
        },
        pullRequest: {
          ...t.pullRequest,
          branches: parseList(prBranchesText),
        },
      },
      p,
      cancel,
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 flex items-end lg:items-center justify-center p-0 lg:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full lg:max-w-lg bg-white rounded-t-3xl lg:rounded-2xl max-h-[90vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mt-2.5 lg:hidden shrink-0" />
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between shrink-0">
          <h2 className="text-base font-semibold text-slate-900">Triggers &amp; permissions</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close triggers sheet"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-xl cursor-pointer -mr-2"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="overflow-y-auto px-5 py-4 space-y-5 flex-1 pb-safe">
          {/* Push */}
          <div className="space-y-2.5">
            <label className="flex items-center justify-between min-h-[40px] cursor-pointer">
              <span className="text-sm font-medium text-slate-900">Push</span>
              <input
                type="checkbox"
                checked={t.push.enabled}
                onChange={(e) => setT({ ...t, push: { ...t.push, enabled: e.target.checked } })}
                className="w-5 h-5 accent-sky-600"
              />
            </label>
            {t.push.enabled && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={pushBranchesText}
                  onChange={(e) => setPushBranchesText(e.target.value)}
                  placeholder="Branches: main, develop"
                  className="w-full min-h-[42px] px-3 text-xs font-mono border border-slate-200 rounded-xl"
                />
                <input
                  type="text"
                  value={pushPathsText}
                  onChange={(e) => setPushPathsText(e.target.value)}
                  placeholder="Paths (optional): src/**"
                  className="w-full min-h-[42px] px-3 text-xs font-mono border border-slate-200 rounded-xl"
                />
              </div>
            )}
          </div>

          {/* Pull Request */}
          <div className="space-y-2.5 pt-3 border-t border-slate-100">
            <label className="flex items-center justify-between min-h-[40px] cursor-pointer">
              <span className="text-sm font-medium text-slate-900">Pull request</span>
              <input
                type="checkbox"
                checked={t.pullRequest.enabled}
                onChange={(e) =>
                  setT({ ...t, pullRequest: { ...t.pullRequest, enabled: e.target.checked } })
                }
                className="w-5 h-5 accent-sky-600"
              />
            </label>
            {t.pullRequest.enabled && (
              <input
                type="text"
                value={prBranchesText}
                onChange={(e) => setPrBranchesText(e.target.value)}
                placeholder="Branches: main"
                className="w-full min-h-[42px] px-3 text-xs font-mono border border-slate-200 rounded-xl"
              />
            )}
          </div>

          {/* Manual & Release */}
          <div className="pt-3 border-t border-slate-100 space-y-1">
            <label className="flex items-center justify-between min-h-[44px] cursor-pointer">
              <span className="text-sm font-medium text-slate-900">Manual run (workflow_dispatch)</span>
              <input
                type="checkbox"
                checked={t.workflowDispatch.enabled}
                onChange={(e) =>
                  setT({ ...t, workflowDispatch: { enabled: e.target.checked } })
                }
                className="w-5 h-5 accent-sky-600"
              />
            </label>
            <label className="flex items-center justify-between min-h-[44px] cursor-pointer">
              <span className="text-sm font-medium text-slate-900">On release published</span>
              <input
                type="checkbox"
                checked={t.release.enabled}
                onChange={(e) => setT({ ...t, release: { enabled: e.target.checked } })}
                className="w-5 h-5 accent-sky-600"
              />
            </label>
          </div>

          {/* Schedule */}
          <div className="space-y-2.5 pt-3 border-t border-slate-100">
            <label className="flex items-center justify-between min-h-[40px] cursor-pointer">
              <span className="text-sm font-medium text-slate-900">Schedule (cron)</span>
              <input
                type="checkbox"
                checked={t.schedule.enabled}
                onChange={(e) => setT({ ...t, schedule: { ...t.schedule, enabled: e.target.checked } })}
                className="w-5 h-5 accent-sky-600"
              />
            </label>
            {t.schedule.enabled && (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1.5">
                  {CRON_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setT({ ...t, schedule: { ...t.schedule, cron: preset.cron } })}
                      className={`min-h-[36px] px-3 text-xs font-medium rounded-lg border cursor-pointer ${
                        t.schedule.cron === preset.cron
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={t.schedule.cron}
                  onChange={(e) => setT({ ...t, schedule: { ...t.schedule, cron: e.target.value } })}
                  placeholder="0 0 * * *"
                  className="w-full min-h-[42px] px-3 text-xs font-mono border border-slate-200 rounded-xl"
                />
              </div>
            )}
          </div>

          {/* Permissions & Concurrency */}
          <div className="space-y-3 pt-3 border-t border-slate-100">
            <span className="block text-xs font-semibold text-slate-600">Token permissions</span>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-slate-500">contents</span>
                <select
                  value={p.contents}
                  onChange={(e) => setP({ ...p, contents: e.target.value as WorkflowPermissions['contents'] })}
                  className="w-full min-h-[40px] px-2.5 bg-white border border-slate-200 rounded-lg font-mono"
                >
                  <option value="none">default</option>
                  <option value="read">read</option>
                  <option value="write">write</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-slate-500">packages</span>
                <select
                  value={p.packages}
                  onChange={(e) => setP({ ...p, packages: e.target.value as WorkflowPermissions['packages'] })}
                  className="w-full min-h-[40px] px-2.5 bg-white border border-slate-200 rounded-lg font-mono"
                >
                  <option value="none">default</option>
                  <option value="read">read</option>
                  <option value="write">write</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-slate-500">pages</span>
                <select
                  value={p.pages}
                  onChange={(e) => setP({ ...p, pages: e.target.value as WorkflowPermissions['pages'] })}
                  className="w-full min-h-[40px] px-2.5 bg-white border border-slate-200 rounded-lg font-mono"
                >
                  <option value="none">default</option>
                  <option value="write">write</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-slate-500">id-token</span>
                <select
                  value={p.idToken}
                  onChange={(e) => setP({ ...p, idToken: e.target.value as WorkflowPermissions['idToken'] })}
                  className="w-full min-h-[40px] px-2.5 bg-white border border-slate-200 rounded-lg font-mono"
                >
                  <option value="none">default</option>
                  <option value="write">write</option>
                </select>
              </label>
            </div>

            <label className="flex items-center justify-between min-h-[44px] cursor-pointer pt-1">
              <span className="text-sm text-slate-700">Cancel outdated runs on same branch</span>
              <input
                type="checkbox"
                checked={cancel}
                onChange={(e) => setCancel(e.target.checked)}
                className="w-5 h-5 accent-sky-600"
              />
            </label>
          </div>

          <div className="pt-3 border-t border-slate-100 flex justify-end">
            <button
              type="submit"
              className="min-h-[44px] px-6 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-xl cursor-pointer"
            >
              Apply settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
