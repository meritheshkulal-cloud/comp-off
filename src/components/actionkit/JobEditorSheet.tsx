import { useEffect, useState } from 'react';
import { X, Trash2 } from 'lucide-react';
import type { RunnerOs, WorkflowJob } from '@/src/types/workflow';

interface JobEditorSheetProps {
  job: WorkflowJob | null;
  allJobs: WorkflowJob[];
  canDelete: boolean;
  onClose: () => void;
  onSave: (originalId: string, updated: WorkflowJob) => void;
  onDelete: (jobId: string) => void;
}

const RUNNERS: RunnerOs[] = [
  'ubuntu-latest',
  'ubuntu-24.04',
  'ubuntu-22.04',
  'macos-latest',
  'windows-latest',
];

export function JobEditorSheet({
  job,
  allJobs,
  canDelete,
  onClose,
  onSave,
  onDelete,
}: JobEditorSheetProps) {
  const [draft, setDraft] = useState<WorkflowJob | null>(null);

  useEffect(() => {
    setDraft(job ? { ...job, needs: [...job.needs] } : null);
  }, [job]);

  useEffect(() => {
    if (!job) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [job, onClose]);

  if (!job || !draft) return null;

  const otherJobs = allJobs.filter((j) => j.id !== job.id);

  const toggleNeed = (id: string) => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            needs: prev.needs.includes(id)
              ? prev.needs.filter((n) => n !== id)
              : [...prev.needs, id],
          }
        : prev,
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(job.id, draft);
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
        className="w-full lg:max-w-md bg-white rounded-t-3xl lg:rounded-2xl max-h-[88vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mt-2.5 lg:hidden shrink-0" />
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between shrink-0">
          <h2 className="text-base font-semibold text-slate-900">Edit job</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close job editor"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-xl cursor-pointer -mr-2"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-5 py-4 space-y-4 pb-safe">
          <div>
            <label htmlFor="job-id" className="block text-xs font-medium text-slate-600 mb-1.5">
              Job ID (YAML key)
            </label>
            <input
              id="job-id"
              type="text"
              required
              value={draft.id}
              onChange={(e) =>
                setDraft({ ...draft, id: e.target.value.replace(/[^a-zA-Z0-9_-]/g, '') })
              }
              placeholder="build"
              className="w-full min-h-[44px] px-3.5 text-sm font-mono border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
            />
          </div>

          <div>
            <label htmlFor="job-name" className="block text-xs font-medium text-slate-600 mb-1.5">
              Display name
            </label>
            <input
              id="job-name"
              type="text"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder="Build & Test"
              className="w-full min-h-[44px] px-3.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="job-runner" className="block text-xs font-medium text-slate-600 mb-1.5">
                Runner OS
              </label>
              <select
                id="job-runner"
                value={draft.runsOn}
                onChange={(e) => setDraft({ ...draft, runsOn: e.target.value as RunnerOs })}
                className="w-full min-h-[44px] px-3 text-xs font-mono bg-white border border-slate-200 rounded-xl"
              >
                {RUNNERS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="job-timeout" className="block text-xs font-medium text-slate-600 mb-1.5">
                Timeout (min)
              </label>
              <input
                id="job-timeout"
                type="number"
                min={1}
                max={360}
                value={draft.timeoutMinutes}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    timeoutMinutes: Math.max(1, Math.min(360, Math.round(Number(e.target.value) || 15))),
                  })
                }
                className="w-full min-h-[44px] px-3.5 text-sm font-mono tabular-nums border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div>
            <label htmlFor="job-env" className="block text-xs font-medium text-slate-600 mb-1.5">
              Deployment environment (optional)
            </label>
            <input
              id="job-env"
              type="text"
              value={draft.environment}
              onChange={(e) => setDraft({ ...draft, environment: e.target.value })}
              placeholder="e.g. production"
              className="w-full min-h-[44px] px-3.5 text-sm font-mono border border-slate-200 rounded-xl"
            />
          </div>

          {otherJobs.length > 0 && (
            <div>
              <span className="block text-xs font-medium text-slate-600 mb-2">
                Runs after (needs:)
              </span>
              <div className="flex flex-wrap gap-2">
                {otherJobs.map((other) => {
                  const selected = draft.needs.includes(other.id);
                  return (
                    <button
                      key={other.id}
                      type="button"
                      onClick={() => toggleNeed(other.id)}
                      className={`min-h-[40px] px-3.5 text-xs font-mono font-medium rounded-xl border transition-colors cursor-pointer ${
                        selected
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {other.id}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
            {canDelete ? (
              <button
                type="button"
                onClick={() => {
                  onDelete(job.id);
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3 text-sm font-medium text-red-600 hover:bg-red-50 rounded-xl cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Delete job
              </button>
            ) : (
              <span />
            )}
            <button
              type="submit"
              className="min-h-[44px] px-6 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-xl cursor-pointer"
            >
              Save job
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
