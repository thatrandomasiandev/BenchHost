import { NextResponse } from "next/server";
import { getUsageStats } from "@/lib/storage";
import { effectiveGpuMinuteRate, PRICING } from "@/lib/pricing";

export async function GET() {
  const stats = await getUsageStats();

  return NextResponse.json({
    ...stats,
    pricing: {
      gpu_minute_usd: effectiveGpuMinuteRate(),
      per_eval_run_usd: PRICING.perEvalRunUsd,
      academic_free_gpu_minutes: PRICING.academicFreeGpuMinutesPerMonth,
      academic_free_eval_runs: PRICING.academicFreeEvalRunsPerMonth,
    },
  });
}
