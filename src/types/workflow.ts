export type RunnerOs =
  | 'ubuntu-latest'
  | 'ubuntu-24.04'
  | 'ubuntu-22.04'
  | 'macos-latest'
  | 'windows-latest';

export interface KeyValuePair {
  id: string;
  key: string;
  value: string;
}

export interface WorkflowPermissions {
  contents: 'none' | 'read' | 'write';
  packages: 'none' | 'read' | 'write';
  pages: 'none' | 'write';
  idToken: 'none' | 'write';
  pullRequests: 'none' | 'read' | 'write';
}

export interface WorkflowTriggers {
  push: {
    enabled: boolean;
    branches: string[];
    paths: string[];
  };
  pullRequest: {
    enabled: boolean;
    branches: string[];
  };
  workflowDispatch: {
    enabled: boolean;
  };
  schedule: {
    enabled: boolean;
    cron: string;
  };
  release: {
    enabled: boolean;
  };
}

export type StepType = 'uses' | 'run';

export interface WorkflowStep {
  id: string;
  name: string;
  type: StepType;
  uses: string;
  withInputs: KeyValuePair[];
  runCommand: string;
  workingDirectory: string;
  env: KeyValuePair[];
  ifCondition: string;
  continueOnError: boolean;
  enabled: boolean;
}

export interface WorkflowJob {
  id: string; // YAML key e.g. 'build'
  name: string;
  runsOn: RunnerOs;
  needs: string[];
  timeoutMinutes: number;
  environment: string;
  env: KeyValuePair[];
  steps: WorkflowStep[];
}

export interface WorkflowDefinition {
  id: string;
  name: string;
  fileName: string; // e.g. 'ci.yml'
  description: string;
  updatedAt: string;
  cancelInProgress: boolean;
  triggers: WorkflowTriggers;
  permissions: WorkflowPermissions;
  env: KeyValuePair[];
  jobs: WorkflowJob[];
}

export interface WorkflowIssue {
  id: string;
  severity: 'error' | 'warning';
  message: string;
  location: string;
}

export interface StepPreset {
  id: string;
  category: 'Setup' | 'Code' | 'Build' | 'Deploy' | 'Artifacts';
  label: string;
  summary: string;
  step: Omit<WorkflowStep, 'id'>;
}

export interface WorkflowTemplate {
  id: string;
  category: string;
  name: string;
  summary: string;
  fileName: string;
  build: () => WorkflowDefinition;
}

export type AppTab = 'build' | 'templates' | 'yaml' | 'saved';
