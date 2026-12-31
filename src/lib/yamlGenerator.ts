import type {
  KeyValuePair,
  WorkflowDefinition,
  WorkflowIssue,
  WorkflowJob,
  WorkflowStep,
} from '@/src/types/workflow';

function makeId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createId(prefix = 'id'): string {
  return makeId(prefix);
}

function needsQuotes(val: string): boolean {
  if (val === '') return true;
  if (/^(true|false|null|yes|no|on|off)$/i.test(val)) return true;
  if (/^-?\d+(\.\d+)?$/.test(val)) return true;
  if (/[:#{}[\],&*!|>'"%@`]/.test(val)) return true;
  if (val.startsWith(' ') || val.endsWith(' ')) return true;
  if (val.includes('${{')) return true;
  return false;
}

function formatScalar(raw: string): string {
  const val = raw.trim();
  if (val === '') return '""';
  if (!needsQuotes(val)) return val;
  // Prefer single quotes unless value contains single quote
  if (!val.includes("'")) {
    return `'${val}'`;
  }
  return `"${val.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function emitKvMap(pairs: KeyValuePair[], indent: string, lines: string[]): void {
  const valid = pairs.filter((p) => p.key.trim() !== '');
  for (const pair of valid) {
    lines.push(`${indent}${pair.key.trim()}: ${formatScalar(pair.value)}`);
  }
}

function emitStep(step: WorkflowStep, indent: string, lines: string[]): void {
  const base = `${indent}- `;
  const prop = `${indent}  `;

  if (!step.enabled) {
    lines.push(`${indent}# [Disabled] ${step.name || step.uses || 'Step'}`);
    return;
  }

  const label = step.name.trim();
  if (label) {
    lines.push(`${base}name: ${formatScalar(label)}`);
  }

  const firstKeyPrefix = label ? prop : base;

  if (step.ifCondition.trim()) {
    lines.push(`${label ? prop : base}if: ${step.ifCondition.trim()}`);
  }

  const keyPrefix = label || step.ifCondition.trim() ? prop : base;

  if (step.type === 'uses') {
    lines.push(`${keyPrefix}uses: ${step.uses.trim() || 'actions/checkout@v4'}`);
    const validWith = step.withInputs.filter((w) => w.key.trim() !== '');
    if (validWith.length > 0) {
      lines.push(`${prop}with:`);
      emitKvMap(validWith, `${prop}  `, lines);
    }
  } else {
    const cmd = step.runCommand.replace(/\r\n/g, '\n');
    if (cmd.includes('\n')) {
      lines.push(`${keyPrefix}run: |`);
      for (const cmdLine of cmd.split('\n')) {
        lines.push(`${prop}  ${cmdLine}`);
      }
    } else {
      lines.push(`${keyPrefix}run: ${formatScalar(cmd || 'echo "Hello World"')}`);
    }
    if (step.workingDirectory.trim()) {
      lines.push(`${prop}working-directory: ${formatScalar(step.workingDirectory)}`);
    }
  }

  const validEnv = step.env.filter((e) => e.key.trim() !== '');
  if (validEnv.length > 0) {
    lines.push(`${prop}env:`);
    emitKvMap(validEnv, `${prop}  `, lines);
  }

  if (step.continueOnError) {
    lines.push(`${prop}continue-on-error: true`);
  }

  void firstKeyPrefix;
}

function emitJob(job: WorkflowJob, lines: string[]): void {
  const safeId = job.id.trim() || 'build';
  lines.push(`  ${safeId}:`);
  if (job.name.trim()) {
    lines.push(`    name: ${formatScalar(job.name)}`);
  }
  lines.push(`    runs-on: ${job.runsOn}`);

  if (job.needs.length > 0) {
    if (job.needs.length === 1) {
      lines.push(`    needs: ${job.needs[0]}`);
    } else {
      lines.push(`    needs: [${job.needs.join(', ')}]`);
    }
  }

  if (job.environment.trim()) {
    lines.push(`    environment: ${formatScalar(job.environment)}`);
  }

  if (job.timeoutMinutes > 0 && job.timeoutMinutes !== 360) {
    lines.push(`    timeout-minutes: ${Math.round(job.timeoutMinutes)}`);
  }

  const validEnv = job.env.filter((e) => e.key.trim() !== '');
  if (validEnv.length > 0) {
    lines.push('    env:');
    emitKvMap(validEnv, '      ', lines);
  }

  lines.push('    steps:');
  if (job.steps.length === 0) {
    lines.push('      # Add a step to this job');
  } else {
    job.steps.forEach((step, idx) => {
      if (idx > 0) lines.push('');
      emitStep(step, '      ', lines);
    });
  }
}

export function generateWorkflowYaml(workflow: WorkflowDefinition): string {
  const lines: string[] = [];

  lines.push(`name: ${formatScalar(workflow.name || 'CI')}`);
  lines.push('');

  // Triggers
  const { triggers } = workflow;
  const activeTriggers: string[] = [];
  if (triggers.push.enabled) activeTriggers.push('push');
  if (triggers.pullRequest.enabled) activeTriggers.push('pull_request');
  if (triggers.workflowDispatch.enabled) activeTriggers.push('workflow_dispatch');
  if (triggers.schedule.enabled) activeTriggers.push('schedule');
  if (triggers.release.enabled) activeTriggers.push('release');

  if (activeTriggers.length === 0) {
    lines.push('on: [] # Select at least one trigger');
  } else {
    lines.push('on:');
    if (triggers.push.enabled) {
      const branches = triggers.push.branches.map((b) => b.trim()).filter(Boolean);
      const paths = triggers.push.paths.map((p) => p.trim()).filter(Boolean);
      if (branches.length === 0 && paths.length === 0) {
        lines.push('  push:');
      } else {
        lines.push('  push:');
        if (branches.length > 0) {
          lines.push(`    branches: [${branches.map((b) => formatScalar(b)).join(', ')}]`);
        }
        if (paths.length > 0) {
          lines.push(`    paths: [${paths.map((p) => formatScalar(p)).join(', ')}]`);
        }
      }
    }

    if (triggers.pullRequest.enabled) {
      const branches = triggers.pullRequest.branches.map((b) => b.trim()).filter(Boolean);
      if (branches.length === 0) {
        lines.push('  pull_request:');
      } else {
        lines.push('  pull_request:');
        lines.push(`    branches: [${branches.map((b) => formatScalar(b)).join(', ')}]`);
      }
    }

    if (triggers.schedule.enabled) {
      lines.push('  schedule:');
      lines.push(`    - cron: ${formatScalar(triggers.schedule.cron || '0 0 * * *')}`);
    }

    if (triggers.release.enabled) {
      lines.push('  release:');
      lines.push('    types: [published]');
    }

    if (triggers.workflowDispatch.enabled) {
      lines.push('  workflow_dispatch:');
    }
  }

  // Permissions (emit only non-default configured entries)
  const p = workflow.permissions;
  const permLines: string[] = [];
  if (p.contents !== 'none') permLines.push(`  contents: ${p.contents}`);
  if (p.packages !== 'none') permLines.push(`  packages: ${p.packages}`);
  if (p.pages !== 'none') permLines.push(`  pages: ${p.pages}`);
  if (p.idToken !== 'none') permLines.push(`  id-token: ${p.idToken}`);
  if (p.pullRequests !== 'none') permLines.push(`  pull-requests: ${p.pullRequests}`);
  if (permLines.length > 0) {
    lines.push('');
    lines.push('permissions:');
    lines.push(...permLines);
  }

  // Concurrency
  if (workflow.cancelInProgress) {
    lines.push('');
    lines.push('concurrency:');
    lines.push('  group: ${{ github.workflow }}-${{ github.ref }}');
    lines.push('  cancel-in-progress: true');
  }

  // Workflow-level env
  const validGlobalEnv = workflow.env.filter((e) => e.key.trim() !== '');
  if (validGlobalEnv.length > 0) {
    lines.push('');
    lines.push('env:');
    emitKvMap(validGlobalEnv, '  ', lines);
  }

  // Jobs
  lines.push('');
  lines.push('jobs:');
  if (workflow.jobs.length === 0) {
    lines.push('  # Add at least one job');
  } else {
    workflow.jobs.forEach((job, idx) => {
      if (idx > 0) lines.push('');
      emitJob(job, lines);
    });
  }

  return lines.join('\n') + '\n';
}

export function validateWorkflow(workflow: WorkflowDefinition): WorkflowIssue[] {
  const issues: WorkflowIssue[] = [];

  if (!workflow.name.trim()) {
    issues.push({
      id: 'missing-name',
      severity: 'warning',
      message: 'Workflow has no display name.',
      location: 'Workflow',
    });
  }

  const t = workflow.triggers;
  const anyTrigger =
    t.push.enabled ||
    t.pullRequest.enabled ||
    t.workflowDispatch.enabled ||
    t.schedule.enabled ||
    t.release.enabled;

  if (!anyTrigger) {
    issues.push({
      id: 'no-trigger',
      severity: 'error',
      message: 'Enable at least one trigger (Push, PR, Manual, or Schedule).',
      location: 'Triggers',
    });
  }

  if (t.schedule.enabled) {
    const parts = t.schedule.cron.trim().split(/\s+/);
    if (parts.length !== 5) {
      issues.push({
        id: 'invalid-cron',
        severity: 'error',
        message: 'Cron expression must have exactly 5 fields (e.g. 0 0 * * *).',
        location: 'Schedule trigger',
      });
    }
  }

  if (workflow.jobs.length === 0) {
    issues.push({
      id: 'no-jobs',
      severity: 'error',
      message: 'Add at least one job to run in this workflow.',
      location: 'Jobs',
    });
    return issues;
  }

  const seenIds = new Set<string>();
  const allIds = new Set(workflow.jobs.map((j) => j.id.trim()));

  for (const job of workflow.jobs) {
    const jid = job.id.trim();
    if (!/^[a-zA-Z_][a-zA-Z0-9_-]*$/.test(jid)) {
      issues.push({
        id: `bad-job-id-${jid}`,
        severity: 'error',
        message: `Job ID "${jid || '(empty)'}" must start with a letter and use only letters, numbers, - or _.`,
        location: job.name || 'Job',
      });
    }
    if (seenIds.has(jid)) {
      issues.push({
        id: `dup-job-id-${jid}`,
        severity: 'error',
        message: `Duplicate job ID "${jid}". Each job needs a unique ID.`,
        location: jid,
      });
    }
    seenIds.add(jid);

    for (const dep of job.needs) {
      if (dep === jid) {
        issues.push({
          id: `self-need-${jid}`,
          severity: 'error',
          message: `Job "${jid}" cannot depend on itself.`,
          location: jid,
        });
      } else if (!allIds.has(dep)) {
        issues.push({
          id: `missing-need-${jid}-${dep}`,
          severity: 'warning',
          message: `Job "${jid}" depends on "${dep}", which no longer exists.`,
          location: jid,
        });
      }
    }

    const activeSteps = job.steps.filter((s) => s.enabled);
    if (activeSteps.length === 0) {
      issues.push({
        id: `no-steps-${jid}`,
        severity: 'error',
        message: `Job "${jid}" has no enabled steps.`,
        location: jid,
      });
    }

    for (const step of activeSteps) {
      if (step.type === 'uses') {
        const ref = step.uses.trim();
        if (!ref) {
          issues.push({
            id: `empty-uses-${step.id}`,
            severity: 'error',
            message: `Step "${step.name || 'Untitled'}" is missing an action reference (e.g. actions/checkout@v4).`,
            location: jid,
          });
        } else if (!ref.includes('@')) {
          issues.push({
            id: `no-ref-${step.id}`,
            severity: 'error',
            message: `Action "${ref}" is missing a version tag (e.g. @v4).`,
            location: jid,
          });
        } else if (/@(main|master)$/i.test(ref)) {
          issues.push({
            id: `unpinned-ref-${step.id}`,
            severity: 'warning',
            message: `Action "${ref}" tracks a mutable branch. Pin a version tag like @v4 for stability.`,
            location: jid,
          });
        }
      } else if (!step.runCommand.trim()) {
        issues.push({
          id: `empty-run-${step.id}`,
          severity: 'error',
          message: `Shell step "${step.name || 'Untitled'}" has an empty command.`,
          location: jid,
        });
      }
    }
  }

  return issues;
}

export function sanitizeFileName(raw: string): string {
  const base = raw
    .trim()
    .toLowerCase()
    .replace(/\.(ya?ml)$/i, '')
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${base || 'workflow'}.yml`;
}

export function downloadYamlFile(yaml: string, fileName: string): void {
  const blob = new Blob([yaml], { type: 'text/yaml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = sanitizeFileName(fileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
