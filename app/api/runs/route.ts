import { NextRequest, NextResponse } from "next/server";
import { v4 as uuidv4 } from "uuid";
import { PRICING, calculateRunCost } from "@/lib/pricing";
import {
  createRun,
  getMonthlyAcademicUsage,
} from "@/lib/storage";
import type { RunRecord, SubmitRunRequest } from "@/lib/types";
import { parseStackConfig, queueRun } from "@/lib/worker";

export async function POST(request: NextRequest) {
  let body: SubmitRunRequest;

  try {
    body = (await request.json()) as SubmitRunRequest;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!body.config_yaml || typeof body.config_yaml !== "string") {
    return NextResponse.json(
      { error: "config_yaml is required" },
      { status: 400 }
    );
  }

  let config;
  try {
    config = parseStackConfig(body.config_yaml);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "YAML parse error" },
      { status: 400 }
    );
  }

  const isAcademic = body.is_academic === true;
  const gpuMinutes = config.gpu_minutes ?? PRICING.defaultGpuMinutes;
  const usageThisMonth = isAcademic
    ? await getMonthlyAcademicUsage()
    : undefined;

  const cost = calculateRunCost({
    gpuMinutes,
    evalSeeds: config.eval_seeds,
    isAcademic,
    usageThisMonth,
  });

  const run: RunRecord = {
    id: uuidv4(),
    status: "queued",
    config_yaml: body.config_yaml,
    config,
    created_at: new Date().toISOString(),
    cost_usd: cost.totalUsd,
    gpu_minutes: gpuMinutes,
    is_academic: isAcademic,
  };

  await createRun(run);
  queueRun(run.id);

  return NextResponse.json(
    {
      id: run.id,
      status: run.status,
      cost_usd: run.cost_usd,
      gpu_minutes: run.gpu_minutes,
      is_academic: run.is_academic,
      message: cost.isFullyCoveredByAcademicTier
        ? "Run queued — covered by academic free tier"
        : `Run queued — estimated cost $${run.cost_usd.toFixed(2)}`,
    },
    { status: 201 }
  );
}
