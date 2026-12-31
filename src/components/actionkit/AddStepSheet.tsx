import { useEffect, useMemo, useState } from 'react';
import { X, Search, Plus } from 'lucide-react';
import { STEP_PRESETS, instantiatePreset } from '@/src/lib/templates';
import type { StepPreset, WorkflowStep } from '@/src/types/workflow';

interface AddStepSheetProps {
  open: boolean;
  onClose: () => void;
  onSelectStep: (step: WorkflowStep) => void;
}

const CATEGORIES: Array<'All' | StepPreset['category']> = [
  'All',
  'Code',
  'Setup',
  'Build',
  'Artifacts',
  'Deploy',
];

export function AddStepSheet({ open, onClose, onSelectStep }: AddStepSheetProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All' | StepPreset['category']>('All');

  useEffect(() => {
    if (!open) return;
    setSearch('');
    setCategory('All');
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return STEP_PRESETS.filter((p) => {
      if (category !== 'All' && p.category !== category) return false;
      if (!q) return true;
      return (
        p.label.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });
  }, [search, category]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/45 flex items-end lg:items-center justify-center p-0 lg:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full lg:max-w-lg bg-white rounded-t-3xl lg:rounded-2xl max-h-[88vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-slate-200 rounded-full mx-auto mt-2.5 lg:hidden shrink-0" />
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between shrink-0">
          <h2 className="text-base font-semibold text-slate-900">Add step</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close add step sheet"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-700 rounded-xl cursor-pointer -mr-2"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 pt-4 pb-3 space-y-3 shrink-0 border-b border-slate-100">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search actions, Node, Docker, shell..."
              className="w-full min-h-[44px] pl-10 pr-3.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`min-h-[36px] px-3 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  category === cat
                    ? 'bg-sky-600 text-white border-sky-600'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 pb-safe">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              No matching steps found.
            </div>
          ) : (
            filtered.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  onSelectStep(instantiatePreset(preset));
                  onClose();
                }}
                className="w-full min-h-[60px] px-5 py-3 flex items-center justify-between gap-3 text-left hover:bg-sky-50/60 active:bg-sky-50 transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900 truncate">{preset.label}</p>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    {preset.category} · <span className="font-mono">{preset.summary}</span>
                  </p>
                </div>
                <span className="min-h-[36px] min-w-[36px] rounded-xl bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">
                  <Plus className="w-4 h-4" />
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
