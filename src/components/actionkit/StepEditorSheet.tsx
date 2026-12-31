import { useEffect, useState } from 'react';
import { X, Plus, Trash2, Copy } from 'lucide-react';
import { createId } from '@/src/lib/yamlGenerator';
import type { KeyValuePair, WorkflowStep } from '@/src/types/workflow';

interface StepEditorSheetProps {
  step: WorkflowStep | null;
  onClose: () => void;
  onSave: (updated: WorkflowStep) => void;
  onDuplicate: (step: WorkflowStep) => void;
  onDelete: (stepId: string) => void;
}

export function StepEditorSheet({
  step,
  onClose,
  onSave,
  onDuplicate,
  onDelete,
}: StepEditorSheetProps) {
  const [draft, setDraft] = useState<WorkflowStep | null>(null);

  useEffect(() => {
    setDraft(
      step
        ? {
            ...step,
            withInputs: step.withInputs.map((w) => ({ ...w })),
            env: step.env.map((e) => ({ ...e })),
          }
        : null,
    );
  }, [step]);

  useEffect(() => {
    if (!step) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step, onClose]);

  if (!draft) return null;

  const updateKv = (
    field: 'withInputs' | 'env',
    id: string,
    patch: Partial<KeyValuePair>,
  ) => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            [field]: prev[field].map((item) => (item.id === id ? { ...item, ...patch } : item)),
          }
        : prev,
    );
  };

  const addKv = (field: 'withInputs' | 'env', key = '', value = '') => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            [field]: [...prev[field], { id: createId('kv'), key, value }],
          }
        : prev,
    );
  };

  const removeKv = (field: 'withInputs' | 'env', id: string) => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            [field]: prev[field].filter((item) => item.id !== id),
          }
        : prev,
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSave(draft);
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
          <h2 className="text-base font-semibold text-slate-900">Edit step</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close step editor"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-xl cursor-pointer -mr-2"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="overflow-y-auto px-5 py-4 space-y-5 flex-1">
          {/* Step name */}
          <div>
            <label htmlFor="step-name" className="block text-xs font-medium text-slate-600 mb-1.5">
              Step name
            </label>
            <input
              id="step-name"
              type="text"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder="e.g. Run unit tests"
              className="w-full min-h-[44px] px-3.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
            />
          </div>

          {/* Type switch */}
          <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => setDraft({ ...draft, type: 'uses' })}
              className={`min-h-[40px] text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                draft.type === 'uses' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Use Action (uses:)
            </button>
            <button
              type="button"
              onClick={() => setDraft({ ...draft, type: 'run' })}
              className={`min-h-[40px] text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                draft.type === 'run' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Shell Script (run:)
            </button>
          </div>

          {draft.type === 'uses' ? (
            <div className="space-y-4">
              <div>
                <label htmlFor="step-uses" className="block text-xs font-medium text-slate-600 mb-1.5">
                  Action reference
                </label>
                <input
                  id="step-uses"
                  type="text"
                  value={draft.uses}
                  onChange={(e) => setDraft({ ...draft, uses: e.target.value })}
                  placeholder="actions/checkout@v4"
                  className="w-full min-h-[44px] px-3.5 text-sm font-mono border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-medium text-slate-600">Inputs (with:)</span>
                  <button
                    type="button"
                    onClick={() => addKv('withInputs')}
                    className="inline-flex items-center gap-1 min-h-[36px] px-2.5 text-xs font-medium text-sky-700 hover:bg-sky-50 rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add input
                  </button>
                </div>
                {draft.withInputs.length === 0 ? (
                  <p className="text-xs text-slate-400">No extra inputs.</p>
                ) : (
                  <div className="space-y-2">
                    {draft.withInputs.map((pair) => (
                      <div key={pair.id} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={pair.key}
                          onChange={(e) => updateKv('withInputs', pair.id, { key: e.target.value })}
                          placeholder="key"
                          className="w-2/5 min-h-[42px] px-2.5 text-xs font-mono border border-slate-200 rounded-lg"
                        />
                        <input
                          type="text"
                          value={pair.value}
                          onChange={(e) => updateKv('withInputs', pair.id, { value: e.target.value })}
                          placeholder="value"
                          className="flex-1 min-h-[42px] px-2.5 text-xs font-mono border border-slate-200 rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => removeKv('withInputs', pair.id)}
                          aria-label="Remove input"
                          className="min-h-[42px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div>
                <label htmlFor="step-run" className="block text-xs font-medium text-slate-600 mb-1.5">
                  Shell command(s)
                </label>
                <textarea
                  id="step-run"
                  rows={4}
                  value={draft.runCommand}
                  onChange={(e) => setDraft({ ...draft, runCommand: e.target.value })}
                  placeholder={'npm ci\nnpm test'}
                  className="w-full px-3.5 py-2.5 text-sm font-mono bg-slate-950 text-emerald-300 border border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500/30"
                />
              </div>
              <div>
                <label htmlFor="step-wd" className="block text-xs font-medium text-slate-600 mb-1.5">
                  Working directory (optional)
                </label>
                <input
                  id="step-wd"
                  type="text"
                  value={draft.workingDirectory}
                  onChange={(e) => setDraft({ ...draft, workingDirectory: e.target.value })}
                  placeholder="e.g. ./frontend"
                  className="w-full min-h-[44px] px-3.5 text-sm font-mono border border-slate-200 rounded-xl"
                />
              </div>
            </div>
          )}

          {/* Env vars */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-slate-600">Env &amp; Secrets</span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => addKv('env', 'API_KEY', '${{ secrets.API_KEY }}')}
                  className="min-h-[36px] px-2 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg cursor-pointer"
                >
                  + Secret
                </button>
                <button
                  type="button"
                  onClick={() => addKv('env')}
                  className="inline-flex items-center gap-1 min-h-[36px] px-2 text-xs font-medium text-sky-700 hover:bg-sky-50 rounded-lg cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add
                </button>
              </div>
            </div>
            {draft.env.length > 0 && (
              <div className="space-y-2">
                {draft.env.map((pair) => (
                  <div key={pair.id} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={pair.key}
                      onChange={(e) => updateKv('env', pair.id, { key: e.target.value })}
                      placeholder="ENV_VAR"
                      className="w-2/5 min-h-[42px] px-2.5 text-xs font-mono border border-slate-200 rounded-lg"
                    />
                    <input
                      type="text"
                      value={pair.value}
                      onChange={(e) => updateKv('env', pair.id, { value: e.target.value })}
                      placeholder="${{ secrets.NAME }}"
                      className="flex-1 min-h-[42px] px-2.5 text-xs font-mono border border-slate-200 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() => removeKv('env', pair.id)}
                      aria-label="Remove env variable"
                      className="min-h-[42px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Condition & Toggles */}
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div>
              <label htmlFor="step-if" className="block text-xs font-medium text-slate-600 mb-1.5">
                Condition (if: optional)
              </label>
              <input
                id="step-if"
                type="text"
                value={draft.ifCondition}
                onChange={(e) => setDraft({ ...draft, ifCondition: e.target.value })}
                placeholder="e.g. github.ref == 'refs/heads/main'"
                className="w-full min-h-[44px] px-3.5 text-xs font-mono border border-slate-200 rounded-xl"
              />
            </div>

            <label className="flex items-center justify-between min-h-[44px] cursor-pointer">
              <span className="text-sm text-slate-700">Continue on error</span>
              <input
                type="checkbox"
                checked={draft.continueOnError}
                onChange={(e) => setDraft({ ...draft, continueOnError: e.target.checked })}
                className="w-5 h-5 accent-sky-600 rounded"
              />
            </label>

            <label className="flex items-center justify-between min-h-[44px] cursor-pointer">
              <span className="text-sm text-slate-700">Enabled in workflow</span>
              <input
                type="checkbox"
                checked={draft.enabled}
                onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
                className="w-5 h-5 accent-sky-600 rounded"
              />
            </label>
          </div>

          {/* Action bar inside form */}
          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 pb-safe">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  onDuplicate(draft);
                  onClose();
                }}
                aria-label="Duplicate step"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-500 hover:bg-slate-100 rounded-xl cursor-pointer"
              >
                <Copy className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onDelete(draft.id);
                  onClose();
                }}
                aria-label="Delete step"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-red-600 hover:bg-red-50 rounded-xl cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
            <button
              type="submit"
              className="min-h-[44px] px-6 text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-xl transition-colors cursor-pointer"
            >
              Save step
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
