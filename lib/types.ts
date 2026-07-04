export type RunStatus = "queued" | "running" | "completed" | "failed";

export interface StackConfig {
  lab?: string;
  modules: string[];
  knobs: Record<string, number>;
  gpu_minutes?: number;
  eval_seeds?: number;
}

export interface Certificate {
  run_id: string;
  lab: string;
  compound_excess: number;
  knobs: Record<string, number>;
  module_couplings: Record<string, number>;
  violation_severity: Record<string, number>;
  benchmark_version: string;
  completed_at: string;
}

export interface RunRecord {
  id: string;
  status: RunStatus;
  config_yaml: string;
  config: StackConfig;
  created_at: string;
  started_at?: string;
  completed_at?: string;
  certificate?: Certificate;
  cost_usd: number;
  gpu_minutes: number;
  is_academic: boolean;
  error?: string;
}

export interface UsageStats {
  total_runs: number;
  completed_runs: number;
  failed_runs: number;
  queued_runs: number;
  running_runs: number;
  total_gpu_minutes: number;
  total_billed_usd: number;
  academic_runs: number;
  academic_savings_usd: number;
  period_start: string;
  period_end: string;
}

export interface SubmitRunRequest {
  config_yaml: string;
  is_academic?: boolean;
}

export interface SubmitRunResponse {
  id: string;
  status: RunStatus;
  cost_usd: number;
  gpu_minutes: number;
  is_academic: boolean;
  message: string;
}
