import yaml from "js-yaml";
import type { Certificate, RunRecord, StackConfig } from "./types";
import { updateRun } from "./storage";

const QUEUED_DELAY_MS = 800;
const RUNNING_DELAY_MS = 2500;

const DEFAULT_MODULES = [
  "perception",
  "state_estimation",
  "planning",
  "control",
];

function hashString(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) {
    h = (h << 5) - h + s.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h);
}

function seededRandom(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

function generateCertificate(run: RunRecord): Certificate {
  const seed = hashString(run.id + run.config_yaml);
  const rand = seededRandom(seed);

  const modules = run.config.modules.length > 0 ? run.config.modules : DEFAULT_MODULES;
  const knobs = run.config.knobs;

  const violation_severity: Record<string, number> = {};
  const module_couplings: Record<string, number> = {};

  for (const mod of modules) {
    violation_severity[mod] =
      Math.round((0.05 + rand() * 0.45) * 1000) / 1000;
  }

  for (let i = 0; i < modules.length - 1; i++) {
    const key = `${modules[i]}→${modules[i + 1]}`;
    module_couplings[key] =
      Math.round((0.1 + rand() * 0.6) * 1000) / 1000;
  }

  const avgViolation =
    Object.values(violation_severity).reduce((a, b) => a + b, 0) /
    Object.values(violation_severity).length;

  const avgCoupling =
    Object.values(module_couplings).reduce((a, b) => a + b, 0) /
    Math.max(1, Object.values(module_couplings).length);

  const knobPenalty = Object.values(knobs).reduce(
    (s, v) => s + Math.abs(v - 0.5) * 0.08,
    0
  );

  const compound_excess =
    Math.round((avgViolation * avgCoupling + knobPenalty) * 1000) / 1000;

  return {
    run_id: run.id,
    lab: run.config.lab ?? "unknown-lab",
    compound_excess,
    knobs,
    module_couplings,
    violation_severity,
    benchmark_version: "discovery-tool-v0.3.1-sim",
    completed_at: new Date().toISOString(),
  };
}

async function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Simulated benchmark worker. No real GPU required for v1.
 * Transitions: queued → running → completed (or failed on invalid config).
 */
export async function processRun(runId: string): Promise<void> {
  const run = await import("./storage").then((m) => m.getRunById(runId));
  if (!run || run.status !== "queued") return;

  await delay(QUEUED_DELAY_MS);
  await updateRun(runId, {
    status: "running",
    started_at: new Date().toISOString(),
  });

  await delay(RUNNING_DELAY_MS);

  try {
    if (run.config.modules.length === 0 && !run.config_yaml.includes("modules:")) {
      throw new Error("Stack config must declare at least one module");
    }

    const certificate = generateCertificate(run);
    await updateRun(runId, {
      status: "completed",
      completed_at: certificate.completed_at,
      certificate,
    });
  } catch (err) {
    await updateRun(runId, {
      status: "failed",
      completed_at: new Date().toISOString(),
      error: err instanceof Error ? err.message : "Unknown processing error",
    });
  }
}

export function queueRun(runId: string): void {
  processRun(runId).catch((err) => {
    console.error(`[worker] run ${runId} failed:`, err);
    updateRun(runId, {
      status: "failed",
      error: err instanceof Error ? err.message : "Worker crash",
      completed_at: new Date().toISOString(),
    });
  });
}

export function parseStackConfig(yamlText: string): StackConfig {
  const parsed = yaml.load(yamlText) as Record<string, unknown>;

  if (!parsed || typeof parsed !== "object") {
    throw new Error("Invalid YAML: expected object root");
  }

  const modules = Array.isArray(parsed.modules)
    ? (parsed.modules as unknown[]).map(String)
    : [];

  const knobs: Record<string, number> = {};
  if (parsed.knobs && typeof parsed.knobs === "object") {
    for (const [k, v] of Object.entries(parsed.knobs as Record<string, unknown>)) {
      knobs[k] = Number(v);
    }
  }

  return {
    lab: parsed.lab ? String(parsed.lab) : undefined,
    modules,
    knobs,
    gpu_minutes: parsed.gpu_minutes ? Number(parsed.gpu_minutes) : undefined,
    eval_seeds: parsed.eval_seeds ? Number(parsed.eval_seeds) : undefined,
  };
}
