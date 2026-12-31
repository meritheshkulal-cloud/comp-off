import { useEffect, useMemo, useState } from 'react';
import {
  Wrench,
  LayoutGrid,
  Code2,
  Bookmark,
  Plus,
  ChevronUp,
  ChevronDown,
  ChevronRight,
  SlidersHorizontal,
  Terminal,
  Box,
  Save,
  Trash2,
  Copy,
  Download,
  Check,
  AlertCircle,
} from 'lucide-react';
import { AddStepSheet } from '@/src/components/actionkit/AddStepSheet';
import { JobEditorSheet } from '@/src/components/actionkit/JobEditorSheet';
import { StepEditorSheet } from '@/src/components/actionkit/StepEditorSheet';
import { TriggersSheet } from '@/src/components/actionkit/TriggersSheet';
import { YamlPreviewPanel } from '@/src/components/actionkit/YamlPreviewPanel';
import { WORKFLOW_TEMPLATES } from '@/src/lib/templates';
import {
  createId,
  downloadYamlFile,
  generateWorkflowYaml,
  sanitizeFileName,
  validateWorkflow,
} from '@/src/lib/yamlGenerator';
import type {
  AppTab,
  WorkflowDefinition,
  WorkflowJob,
  WorkflowStep,
} from '@/src/types/workflow';

const DRAFT_STORAGE_KEY = 'actionkit_active_workflow_v1';
const SAVED_STORAGE_KEY = 'actionkit_saved_workflows_v1';

function loadInitialDraft(): WorkflowDefinition {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WorkflowDefinition;
      if (parsed && Array.isArray(parsed.jobs)) return parsed;
    }
  } catch {
    // Fallback to default template
  }
  return WORKFLOW_TEMPLATES[0].build();
}

function loadSavedWorkflows(): WorkflowDefinition[] {
  try {
    const raw = localStorage.getItem(SAVED_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WorkflowDefinition[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore storage parse failure
  }
  return [];
}

function formatTriggerSummary(wf: WorkflowDefinition): string {
  const parts: string[] = [];
  if (wf.triggers.push.enabled) {
    const br = wf.triggers.push.branches;
    parts.push(br.length > 0 ? `push (${br.join(', ')})` : 'push');
  }
  if (wf.triggers.pullRequest.enabled) {
    parts.push('pull_request');
  }
  if (wf.triggers.workflowDispatch.enabled) {
    parts.push('manual');
  }
  if (wf.triggers.schedule.enabled) {
    parts.push(`cron ${wf.triggers.schedule.cron || '0 0 * * *'}`);
  }
  if (wf.triggers.release.enabled) {
    parts.push('release');
  }
  return parts.length > 0 ? parts.join(' · ') : 'No triggers selected';
}

function formatShortTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(d);
}

export default function App() {
  const [workflow, setWorkflow] = useState<WorkflowDefinition>(() => loadInitialDraft());
  const [savedList, setSavedList] = useState<WorkflowDefinition[]>(() => loadSavedWorkflows());
  const [activeTab, setActiveTab] = useState<AppTab>('build');
  const [selectedJobId, setSelectedJobId] = useState<string>(() => workflow.jobs[0]?.id ?? '');

  // Sheets
  const [triggersOpen, setTriggersOpen] = useState(false);
  const [addStepOpen, setAddStepOpen] = useState(false);
  const [editingStep, setEditingStep] = useState<WorkflowStep | null>(null);
  const [editingJob, setEditingJob] = useState<WorkflowJob | null>(null);

  const [toast, setToast] = useState<string | null>(null);
  const [copiedTop, setCopiedTop] = useState(false);

  // Persist active draft
  useEffect(() => {
    try {
      localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(workflow));
    } catch {
      // Ignore quota errors
    }
  }, [workflow]);

  // Persist saved library
  useEffect(() => {
    try {
      localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify(savedList));
    } catch {
      // Ignore quota errors
    }
  }, [savedList]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2200);
    return () => window.clearTimeout(t);
  }, [toast]);

  // Keep selectedJobId pointing at a valid job
  const currentJob =
    workflow.jobs.find((j) => j.id === selectedJobId) ?? workflow.jobs[0] ?? null;

  const yamlOutput = useMemo(() => generateWorkflowYaml(workflow), [workflow]);
  const issues = useMemo(() => validateWorkflow(workflow), [workflow]);
  const errorCount = useMemo(
    () => issues.filter((i) => i.severity === 'error').length,
    [issues],
  );

  const mutateWorkflow = (updater: (prev: WorkflowDefinition) => WorkflowDefinition) => {
    setWorkflow((prev) => ({
      ...updater(prev),
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleCopyTop = async () => {
    try {
      await navigator.clipboard.writeText(yamlOutput);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = yamlOutput;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedTop(true);
    setToast('YAML copied');
    window.setTimeout(() => setCopiedTop(false), 1600);
  };

  const handleSaveToLibrary = () => {
    const snapshot: WorkflowDefinition = {
      ...workflow,
      id: workflow.id || createId('wf'),
      fileName: sanitizeFileName(workflow.fileName),
      updatedAt: new Date().toISOString(),
    };
    setSavedList((prev) => {
      const exists = prev.some((item) => item.id === snapshot.id);
      if (exists) {
        return prev.map((item) => (item.id === snapshot.id ? snapshot : item));
      }
      return [snapshot, ...prev];
    });
    setToast(`Saved ${snapshot.fileName}`);
  };

  const handleAddJob = () => {
    const baseNum = workflow.jobs.length + 1;
    let newId = `job-${baseNum}`;
    let counter = baseNum;
    while (workflow.jobs.some((j) => j.id === newId)) {
      counter += 1;
      newId = `job-${counter}`;
    }
    const newJob: WorkflowJob = {
      id: newId,
      name: `Job ${counter}`,
      runsOn: 'ubuntu-latest',
      needs: currentJob ? [currentJob.id] : [],
      timeoutMinutes: 15,
      environment: '',
      env: [],
      steps: [
        {
          id: createId('step'),
          name: 'Checkout repository',
          type: 'uses',
          uses: 'actions/checkout@v4',
          withInputs: [],
          runCommand: '',
          workingDirectory: '',
          env: [],
          ifCondition: '',
          continueOnError: false,
          enabled: true,
        },
      ],
    };
    mutateWorkflow((prev) => ({
      ...prev,
      jobs: [...prev.jobs, newJob],
    }));
    setSelectedJobId(newJob.id);
    setToast(`Added job "${newJob.id}"`);
  };

  const handleSaveJob = (originalId: string, updated: WorkflowJob) => {
    const safeId = updated.id.trim() || originalId;
    mutateWorkflow((prev) => ({
      ...prev,
      jobs: prev.jobs.map((j) => {
        if (j.id === originalId) {
          return { ...updated, id: safeId };
        }
        // Keep `needs` references synced on rename
        if (safeId !== originalId && j.needs.includes(originalId)) {
          return {
            ...j,
            needs: j.needs.map((n) => (n === originalId ? safeId : n)),
          };
        }
        return j;
      }),
    }));
    if (selectedJobId === originalId) {
      setSelectedJobId(safeId);
    }
    setToast('Job updated');
  };

  const handleDeleteJob = (jobId: string) => {
    mutateWorkflow((prev) => {
      const nextJobs = prev.jobs
        .filter((j) => j.id !== jobId)
        .map((j) => ({ ...j, needs: j.needs.filter((n) => n !== jobId) }));
      return { ...prev, jobs: nextJobs };
    });
    const remaining = workflow.jobs.filter((j) => j.id !== jobId);
    setSelectedJobId(remaining[0]?.id ?? '');
    setToast(`Removed job "${jobId}"`);
  };

  const handleAddStep = (step: WorkflowStep) => {
    if (!currentJob) return;
    mutateWorkflow((prev) => ({
      ...prev,
      jobs: prev.jobs.map((j) =>
        j.id === currentJob.id ? { ...j, steps: [...j.steps, step] } : j,
      ),
    }));
    setToast('Step added');
  };

  const handleSaveStep = (updated: WorkflowStep) => {
    if (!currentJob) return;
    mutateWorkflow((prev) => ({
      ...prev,
      jobs: prev.jobs.map((j) =>
        j.id === currentJob.id
          ? { ...j, steps: j.steps.map((s) => (s.id === updated.id ? updated : s)) }
          : j,
      ),
    }));
    setToast('Step updated');
  };

  const handleDuplicateStep = (step: WorkflowStep) => {
    if (!currentJob) return;
    const copy: WorkflowStep = {
      ...step,
      id: createId('step'),
      name: step.name ? `${step.name} (copy)` : '',
      withInputs: step.withInputs.map((w) => ({ ...w, id: createId('kv') })),
      env: step.env.map((e) => ({ ...e, id: createId('kv') })),
    };
    mutateWorkflow((prev) => ({
      ...prev,
      jobs: prev.jobs.map((j) => {
        if (j.id !== currentJob.id) return j;
        const idx = j.steps.findIndex((s) => s.id === step.id);
        const nextSteps = [...j.steps];
        nextSteps.splice(idx >= 0 ? idx + 1 : nextSteps.length, 0, copy);
        return { ...j, steps: nextSteps };
      }),
    }));
    setToast('Step duplicated');
  };

  const handleDeleteStep = (stepId: string) => {
    if (!currentJob) return;
    mutateWorkflow((prev) => ({
      ...prev,
      jobs: prev.jobs.map((j) =>
        j.id === currentJob.id
          ? { ...j, steps: j.steps.filter((s) => s.id !== stepId) }
          : j,
      ),
    }));
    setToast('Step removed');
  };

  const handleMoveStep = (stepId: string, direction: -1 | 1) => {
    if (!currentJob) return;
    mutateWorkflow((prev) => ({
      ...prev,
      jobs: prev.jobs.map((j) => {
        if (j.id !== currentJob.id) return j;
        const idx = j.steps.findIndex((s) => s.id === stepId);
        const target = idx + direction;
        if (idx < 0 || target < 0 || target >= j.steps.length) return j;
        const nextSteps = [...j.steps];
        const [item] = nextSteps.splice(idx, 1);
        nextSteps.splice(target, 0, item);
        return { ...j, steps: nextSteps };
      }),
    }));
  };

  const handleLoadTemplate = (templateId: string) => {
    const tpl = WORKFLOW_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    const built = tpl.build();
    setWorkflow(built);
    setSelectedJobId(built.jobs[0]?.id ?? '');
    setActiveTab('build');
    setToast(`Loaded ${tpl.name}`);
  };

  const handleLoadSaved = (item: WorkflowDefinition) => {
    setWorkflow(item);
    setSelectedJobId(item.jobs[0]?.id ?? '');
    setActiveTab('build');
    setToast(`Opened ${item.fileName}`);
  };

  const handleDeleteSaved = (id: string) => {
    setSavedList((prev) => prev.filter((item) => item.id !== id));
    setToast('Deleted from library');
  };

  const navTabs: { id: AppTab; label: string; icon: typeof Wrench; badge?: number }[] = [
    { id: 'build', label: 'Build', icon: Wrench },
    { id: 'templates', label: 'Templates', icon: LayoutGrid },
    { id: 'yaml', label: 'YAML', icon: Code2, badge: errorCount > 0 ? errorCount : undefined },
    { id: 'saved', label: 'Saved', icon: Bookmark, badge: savedList.length > 0 ? savedList.length : undefined },
  ];

  // Builder main column (reused inside mobile Build tab and desktop left column)
  const builderSection = (
    <div className="space-y-4">
      {/* Workflow Identity Card */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-7">
            <label htmlFor="wf-name" className="block text-xs font-medium text-slate-500 mb-1">
              Workflow name
            </label>
            <input
              id="wf-name"
              type="text"
              value={workflow.name}
              onChange={(e) => mutateWorkflow((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="e.g. Node.js CI"
              className="w-full min-h-[44px] px-3.5 text-sm font-medium bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
            />
          </div>
          <div className="sm:col-span-5">
            <label htmlFor="wf-file" className="block text-xs font-medium text-slate-500 mb-1">
              File name
            </label>
            <input
              id="wf-file"
              type="text"
              value={workflow.fileName}
              onChange={(e) => mutateWorkflow((prev) => ({ ...prev, fileName: e.target.value }))}
              onBlur={() =>
                mutateWorkflow((prev) => ({ ...prev, fileName: sanitizeFileName(prev.fileName) }))
              }
              placeholder="ci.yml"
              className="w-full min-h-[44px] px-3.5 text-sm font-mono bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:bg-white focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
            />
          </div>
        </div>

        {/* Triggers tap row */}
        <button
          type="button"
          onClick={() => setTriggersOpen(true)}
          className="w-full min-h-[52px] px-3.5 py-2.5 bg-sky-50/70 hover:bg-sky-50 border border-sky-200/80 rounded-xl flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold text-sky-900">Triggers &amp; permissions</p>
            <p className="text-xs font-mono text-sky-700 truncate mt-0.5">
              {formatTriggerSummary(workflow)}
            </p>
          </div>
          <SlidersHorizontal className="w-4 h-4 text-sky-700 shrink-0" />
        </button>
      </section>

      {/* Jobs Selector Strip */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-semibold text-slate-900">Jobs</h2>
          <button
            type="button"
            onClick={handleAddJob}
            className="inline-flex items-center gap-1 min-h-[40px] px-3 text-xs font-semibold text-sky-700 hover:bg-sky-50 rounded-xl transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add job
          </button>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {workflow.jobs.map((job) => {
            const active = currentJob?.id === job.id;
            return (
              <button
                key={job.id}
                type="button"
                onClick={() => setSelectedJobId(job.id)}
                className={`min-h-[44px] px-4 rounded-xl border text-left transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-sky-600 text-white border-sky-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:border-sky-300'
                }`}
              >
                <span className="font-mono text-xs font-semibold">{job.id}</span>
                <span
                  className={`ml-2 text-xs font-mono tabular-nums ${
                    active ? 'text-sky-100' : 'text-slate-400'
                  }`}
                >
                  {job.steps.length}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Job Card + Steps List */}
      {currentJob && (
        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <button
            type="button"
            onClick={() => setEditingJob(currentJob)}
            className="w-full px-4 sm:px-5 py-4 border-b border-slate-100 hover:bg-slate-50 transition-colors flex items-center justify-between gap-3 text-left cursor-pointer"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-semibold text-slate-900 truncate">
                  {currentJob.name || currentJob.id}
                </h3>
                <span className="font-mono text-xs text-slate-500">
                  {currentJob.runsOn}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5 truncate">
                ID: <span className="font-mono">{currentJob.id}</span>
                {' · '}
                {currentJob.steps.filter((s) => s.enabled).length} active steps
                {currentJob.needs.length > 0 && (
                  <>
                    {' · '}
                    needs <span className="font-mono text-sky-700">{currentJob.needs.join(', ')}</span>
                  </>
                )}
              </p>
            </div>
            <span className="text-xs font-medium text-sky-700 whitespace-nowrap shrink-0">
              Configure
            </span>
          </button>

          {/* Steps */}
          {currentJob.steps.length === 0 ? (
            <div className="px-5 py-10 text-center">
              <p className="text-sm text-slate-600">No steps in this job yet.</p>
              <button
                type="button"
                onClick={() => setAddStepOpen(true)}
                className="mt-3 min-h-[44px] px-4 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-xl cursor-pointer"
              >
                Add first step
              </button>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {currentJob.steps.map((step, index) => (
                <div
                  key={step.id}
                  className={`flex items-center gap-1 pr-2 transition-colors ${
                    step.enabled ? 'bg-white hover:bg-sky-50/40' : 'bg-slate-50/80 opacity-65'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setEditingStep(step)}
                    className="flex-1 min-w-0 min-h-[64px] pl-4 sm:pl-5 py-3 flex items-center gap-3 text-left cursor-pointer"
                  >
                    <span
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        step.type === 'uses'
                          ? 'bg-sky-50 text-sky-700'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {step.type === 'uses' ? (
                        <Box className="w-4 h-4" />
                      ) : (
                        <Terminal className="w-4 h-4" />
                      )}
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {step.name || (step.type === 'uses' ? step.uses : 'Shell command')}
                        {!step.enabled && (
                          <span className="ml-2 text-xs font-normal text-slate-500">
                            (Disabled)
                          </span>
                        )}
                      </p>
                      <p className="text-xs font-mono text-slate-500 truncate mt-0.5">
                        {step.type === 'uses'
                          ? step.uses || 'Missing action ref'
                          : step.runCommand.split('\n')[0] || 'Empty command'}
                      </p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-300 shrink-0 hidden sm:block" />
                  </button>

                  {/* Thumb-friendly reorder buttons */}
                  <div className="flex items-center shrink-0">
                    <button
                      type="button"
                      disabled={index === 0}
                      onClick={() => handleMoveStep(step.id, -1)}
                      aria-label="Move step up"
                      className="min-h-[44px] min-w-[38px] flex items-center justify-center text-slate-400 hover:text-sky-700 disabled:opacity-25 rounded-lg cursor-pointer"
                    >
                      <ChevronUp className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={index === currentJob.steps.length - 1}
                      onClick={() => handleMoveStep(step.id, 1)}
                      aria-label="Move step down"
                      className="min-h-[44px] min-w-[38px] flex items-center justify-center text-slate-400 hover:text-sky-700 disabled:opacity-25 rounded-lg cursor-pointer"
                    >
                      <ChevronDown className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Add step CTA footer */}
          <div className="p-3 border-t border-slate-100 bg-slate-50/60">
            <button
              type="button"
              onClick={() => setAddStepOpen(true)}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 text-sm font-semibold text-sky-700 bg-white hover:bg-sky-50 border border-sky-200 rounded-xl transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add step
            </button>
          </div>
        </section>
      )}
    </div>
  );

  // Templates section
  const templatesSection = (
    <div className="space-y-3">
      <div className="px-1">
        <h2 className="text-base font-semibold text-slate-900">Starter workflows</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Tap any template to load it into the builder and customize it.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {WORKFLOW_TEMPLATES.map((tpl) => (
          <button
            key={tpl.id}
            type="button"
            onClick={() => handleLoadTemplate(tpl.id)}
            className="bg-white border border-slate-200 hover:border-sky-400 rounded-2xl p-4 text-left transition-colors flex flex-col justify-between gap-3 cursor-pointer"
          >
            <div>
              <p className="text-xs font-medium text-sky-700">{tpl.category}</p>
              <h3 className="text-sm font-semibold text-slate-900 mt-1">{tpl.name}</h3>
              <p className="text-xs text-slate-600 leading-relaxed mt-1.5">{tpl.summary}</p>
            </div>
            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="font-mono text-slate-500">{tpl.fileName}</span>
              <span className="font-semibold text-sky-700">Use template</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );

  // Saved Library section
  const savedSection = (
    <div className="space-y-3">
      <div className="flex items-center justify-between px-1 gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Saved workflows</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Stored privately on this device.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSaveToLibrary}
          className="inline-flex items-center gap-1.5 min-h-[42px] px-4 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-xl whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Save className="w-3.5 h-3.5" />
          Save current
        </button>
      </div>

      {savedList.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center">
          <p className="text-sm font-medium text-slate-800">No saved workflows yet</p>
          <p className="text-xs text-slate-500 mt-1">
            Tap &ldquo;Save current&rdquo; to keep a copy of {sanitizeFileName(workflow.fileName)} in your library.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100 overflow-hidden">
          {savedList.map((item) => {
            const yaml = generateWorkflowYaml(item);
            return (
              <div
                key={item.id}
                className="p-4 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => handleLoadSaved(item)}
                  className="min-w-0 flex-1 text-left cursor-pointer"
                >
                  <p className="text-sm font-semibold text-slate-900 truncate">{item.name}</p>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    <span className="font-mono">{item.fileName}</span>
                    {' · '}
                    {item.jobs.length} {item.jobs.length === 1 ? 'job' : 'jobs'}
                    {item.updatedAt && ` · ${formatShortTimestamp(item.updatedAt)}`}
                  </p>
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => downloadYamlFile(yaml, item.fileName)}
                    aria-label={`Download ${item.fileName}`}
                    className="min-h-[42px] min-w-[42px] flex items-center justify-center text-sky-700 hover:bg-sky-50 rounded-xl cursor-pointer"
                  >
                    <Download className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteSaved(item.id)}
                    aria-label={`Delete ${item.name}`}
                    className="min-h-[42px] min-w-[42px] flex items-center justify-center text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f5f8fb] text-slate-900 flex flex-col">
      {/* Compact 48px Mobile Top Bar (expands cleanly on desktop) */}
      <header className="sticky top-0 z-30 h-12 lg:h-14 bg-white/95 backdrop-blur-md border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6 min-w-0">
          <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            ActionKit
          </span>

          {/* Desktop nav tabs */}
          <nav className="hidden lg:flex items-center gap-1" aria-label="Workspace sections">
            {(['build', 'templates', 'saved'] as const).map((tabId) => {
              const labels = { build: 'Builder', templates: 'Templates', saved: 'Saved' };
              const active = activeTab === tabId || (tabId === 'build' && activeTab === 'yaml');
              return (
                <button
                  key={tabId}
                  type="button"
                  onClick={() => setActiveTab(tabId)}
                  className={`px-3 py-1.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-sky-50 text-sky-800'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                  }`}
                >
                  {labels[tabId]}
                  {tabId === 'saved' && savedList.length > 0 && (
                    <span className="ml-1.5 font-mono text-xs text-slate-400 tabular-nums">
                      {savedList.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleSaveToLibrary}
            aria-label="Save workflow"
            className="min-h-[38px] px-2.5 lg:px-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span className="hidden sm:inline">Save</span>
          </button>
          <button
            type="button"
            onClick={handleCopyTop}
            className="min-h-[38px] px-3 inline-flex items-center gap-1.5 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            {copiedTop ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedTop ? 'Copied' : 'Copy YAML'}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 lg:px-6 pt-4 pb-24 lg:py-6">
        {/* Error banner on Build tab when workflow has issues */}
        {errorCount > 0 && activeTab === 'build' && (
          <button
            type="button"
            onClick={() => setActiveTab('yaml')}
            className="w-full mb-4 px-4 py-3 bg-red-50 border border-red-200 rounded-2xl flex items-center justify-between gap-3 text-left lg:hidden cursor-pointer"
          >
            <span className="flex items-center gap-2 text-xs font-medium text-red-800">
              <AlertCircle className="w-4 h-4 shrink-0" />
              {errorCount} workflow issue{errorCount === 1 ? '' : 's'} — tap to inspect
            </span>
            <ChevronRight className="w-4 h-4 text-red-500 shrink-0" />
          </button>
        )}

        {/* Mobile single-tab view */}
        <div className="lg:hidden">
          {activeTab === 'build' && builderSection}
          {activeTab === 'templates' && templatesSection}
          {activeTab === 'yaml' && (
            <YamlPreviewPanel
              yaml={yamlOutput}
              fileName={workflow.fileName}
              issues={issues}
              onCopy={() => setToast('YAML copied')}
            />
          )}
          {activeTab === 'saved' && savedSection}
        </div>

        {/* Desktop 2-column split workspace */}
        <div className="hidden lg:grid lg:grid-cols-12 lg:gap-6 items-start">
          <div className="lg:col-span-7">
            {(activeTab === 'build' || activeTab === 'yaml') && builderSection}
            {activeTab === 'templates' && templatesSection}
            {activeTab === 'saved' && savedSection}
          </div>

          <div className="lg:col-span-5 sticky top-20">
            <YamlPreviewPanel
              yaml={yamlOutput}
              fileName={workflow.fileName}
              issues={issues}
              onCopy={() => setToast('YAML copied')}
            />
          </div>
        </div>
      </main>

      {/* Mobile Bottom Tab Bar (60px — combined with 48px header = 108px < 15% cap) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
      >
        <div className="grid grid-cols-4 h-[60px]">
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`relative flex flex-col items-center justify-center min-h-[44px] transition-colors cursor-pointer ${
                  active ? 'text-sky-600' : 'text-slate-500'
                }`}
              >
                <div className="relative">
                  <Icon className="w-5 h-5" strokeWidth={active ? 2.25 : 1.75} />
                  {tab.badge !== undefined && (
                    <span
                      className={`absolute -top-1.5 -right-2.5 min-w-[16px] h-4 px-1 rounded-full text-[10px] font-mono font-semibold flex items-center justify-center text-white ${
                        tab.id === 'yaml' ? 'bg-red-600' : 'bg-sky-600'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </div>
                <span className={`text-[11px] mt-1 tracking-tight ${active ? 'font-semibold' : 'font-medium'}`}>
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Bottom Sheets */}
      <TriggersSheet
        open={triggersOpen}
        triggers={workflow.triggers}
        permissions={workflow.permissions}
        cancelInProgress={workflow.cancelInProgress}
        onClose={() => setTriggersOpen(false)}
        onSave={(triggers, permissions, cancelInProgress) => {
          mutateWorkflow((prev) => ({
            ...prev,
            triggers,
            permissions,
            cancelInProgress,
          }));
          setToast('Triggers updated');
        }}
      />

      <AddStepSheet
        open={addStepOpen}
        onClose={() => setAddStepOpen(false)}
        onSelectStep={handleAddStep}
      />

      <StepEditorSheet
        step={editingStep}
        onClose={() => setEditingStep(null)}
        onSave={handleSaveStep}
        onDuplicate={handleDuplicateStep}
        onDelete={handleDeleteStep}
      />

      <JobEditorSheet
        job={editingJob}
        allJobs={workflow.jobs}
        canDelete={workflow.jobs.length > 1}
        onClose={() => setEditingJob(null)}
        onSave={handleSaveJob}
        onDelete={handleDeleteJob}
      />

      {/* Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 text-xs font-semibold text-white bg-slate-900 rounded-xl shadow-lg whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
