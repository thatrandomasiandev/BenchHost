import { promises as fs } from "fs";
import path from "path";
import type { RunRecord, UsageStats } from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const RUNS_FILE = path.join(DATA_DIR, "runs.json");

interface RunsStore {
  runs: RunRecord[];
}

async function ensureDataDir(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
}

async function readStore(): Promise<RunsStore> {
  await ensureDataDir();
  try {
    const raw = await fs.readFile(RUNS_FILE, "utf-8");
    return JSON.parse(raw) as RunsStore;
  } catch {
    return { runs: [] };
  }
}

async function writeStore(store: RunsStore): Promise<void> {
  await ensureDataDir();
  await fs.writeFile(RUNS_FILE, JSON.stringify(store, null, 2), "utf-8");
}

export async function getAllRuns(): Promise<RunRecord[]> {
  const store = await readStore();
  return store.runs;
}

export async function getRunById(id: string): Promise<RunRecord | null> {
  const store = await readStore();
  return store.runs.find((r) => r.id === id) ?? null;
}

export async function createRun(run: RunRecord): Promise<RunRecord> {
  const store = await readStore();
  store.runs.push(run);
  await writeStore(store);
  return run;
}

export async function updateRun(
  id: string,
  patch: Partial<RunRecord>
): Promise<RunRecord | null> {
  const store = await readStore();
  const index = store.runs.findIndex((r) => r.id === id);
  if (index === -1) return null;

  store.runs[index] = { ...store.runs[index], ...patch };
  await writeStore(store);
  return store.runs[index];
}

export async function getUsageStats(): Promise<UsageStats> {
  const runs = await getAllRuns();
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const monthRuns = runs.filter(
    (r) => new Date(r.created_at) >= monthStart
  );

  const completed = monthRuns.filter((r) => r.status === "completed");
  const academic = monthRuns.filter((r) => r.is_academic);

  const totalGpuMinutes = completed.reduce((s, r) => s + r.gpu_minutes, 0);
  const totalBilled = completed.reduce((s, r) => s + r.cost_usd, 0);

  const academicSavings = academic.reduce((s, r) => {
    if (!r.is_academic) return s;
    const listPrice =
      r.gpu_minutes * 2.1 * 1.18 + (r.config.eval_seeds ?? 1) * 4.5;
    return s + Math.max(0, listPrice - r.cost_usd);
  }, 0);

  return {
    total_runs: monthRuns.length,
    completed_runs: monthRuns.filter((r) => r.status === "completed").length,
    failed_runs: monthRuns.filter((r) => r.status === "failed").length,
    queued_runs: monthRuns.filter((r) => r.status === "queued").length,
    running_runs: monthRuns.filter((r) => r.status === "running").length,
    total_gpu_minutes: totalGpuMinutes,
    total_billed_usd: Math.round(totalBilled * 100) / 100,
    academic_runs: academic.length,
    academic_savings_usd: Math.round(academicSavings * 100) / 100,
    period_start: monthStart.toISOString(),
    period_end: now.toISOString(),
  };
}

export async function getMonthlyAcademicUsage(): Promise<{
  gpuMinutesUsed: number;
  evalRunsUsed: number;
}> {
  const runs = await getAllRuns();
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const academicRuns = runs.filter(
    (r) =>
      r.is_academic &&
      r.status === "completed" &&
      new Date(r.created_at) >= monthStart
  );

  return {
    gpuMinutesUsed: academicRuns.reduce((s, r) => s + r.gpu_minutes, 0),
    evalRunsUsed: academicRuns.length,
  };
}
