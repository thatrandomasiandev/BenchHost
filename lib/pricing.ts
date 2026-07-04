/**
 * BenchHost unit economics model.
 *
 * Cost basis (v1 estimates for hosted discovery-tool runs):
 * - A100-equivalent GPU: ~$2.10/min at cloud spot (amortized cluster lease)
 * - Orchestration + storage overhead: 18% markup on raw GPU
 * - Per-eval-run fixed cost: API ingress, YAML validation, certificate signing
 *
 * Academic free tier: first 50 GPU-minutes / month per .edu domain.
 */

export const PRICING = {
  /** Raw GPU cost per minute (USD) */
  gpuMinuteUsd: 2.1,

  /** Platform overhead multiplier on GPU compute */
  platformOverheadMultiplier: 1.18,

  /** Fixed fee per eval run (USD) */
  perEvalRunUsd: 4.5,

  /** Default GPU minutes if not specified in stack config */
  defaultGpuMinutes: 12,

  /** Academic free tier: GPU-minutes per calendar month */
  academicFreeGpuMinutesPerMonth: 50,

  /** Academic discount on billable GPU beyond free tier (0.5 = 50% off) */
  academicGpuDiscount: 0.5,

  /** Academic discount on per-eval fee beyond free runs */
  academicEvalDiscount: 0.5,

  /** Free eval runs per month for academic tier */
  academicFreeEvalRunsPerMonth: 5,
} as const;

export interface RunCostInput {
  gpuMinutes: number;
  evalSeeds?: number;
  isAcademic?: boolean;
  usageThisMonth?: {
    gpuMinutesUsed: number;
    evalRunsUsed: number;
  };
}

export interface RunCostBreakdown {
  gpuMinutes: number;
  gpuCostUsd: number;
  evalRuns: number;
  evalCostUsd: number;
  subtotalUsd: number;
  academicCreditUsd: number;
  totalUsd: number;
  isFullyCoveredByAcademicTier: boolean;
}

export function effectiveGpuMinuteRate(): number {
  return PRICING.gpuMinuteUsd * PRICING.platformOverheadMultiplier;
}

export function calculateRunCost(input: RunCostInput): RunCostBreakdown {
  const gpuMinutes = Math.max(1, input.gpuMinutes);
  const evalRuns = Math.max(1, input.evalSeeds ?? 1);
  const usage = input.usageThisMonth ?? { gpuMinutesUsed: 0, evalRunsUsed: 0 };

  const gpuRate = effectiveGpuMinuteRate();
  const rawGpuCost = gpuMinutes * gpuRate;
  const rawEvalCost = evalRuns * PRICING.perEvalRunUsd;

  let gpuCostUsd = rawGpuCost;
  let evalCostUsd = rawEvalCost;
  let academicCreditUsd = 0;

  if (input.isAcademic) {
    const freeGpuRemaining = Math.max(
      0,
      PRICING.academicFreeGpuMinutesPerMonth - usage.gpuMinutesUsed
    );
    const freeEvalRemaining = Math.max(
      0,
      PRICING.academicFreeEvalRunsPerMonth - usage.evalRunsUsed
    );

    const billableGpuMinutes = Math.max(0, gpuMinutes - freeGpuRemaining);
    const billableEvalRuns = Math.max(0, evalRuns - freeEvalRemaining);

    const freeGpuCredit = Math.min(gpuMinutes, freeGpuRemaining) * gpuRate;
    const freeEvalCredit =
      Math.min(evalRuns, freeEvalRemaining) * PRICING.perEvalRunUsd;

    const discountedGpu =
      billableGpuMinutes *
      gpuRate *
      (1 - PRICING.academicGpuDiscount);
    const discountedEval =
      billableEvalRuns *
      PRICING.perEvalRunUsd *
      (1 - PRICING.academicEvalDiscount);

    gpuCostUsd = discountedGpu;
    evalCostUsd = discountedEval;
    academicCreditUsd = freeGpuCredit + freeEvalCredit;
  }

  const subtotalUsd = rawGpuCost + rawEvalCost;
  const totalUsd = Math.round((gpuCostUsd + evalCostUsd) * 100) / 100;
  academicCreditUsd = Math.round(academicCreditUsd * 100) / 100;

  return {
    gpuMinutes,
    gpuCostUsd: Math.round(gpuCostUsd * 100) / 100,
    evalRuns,
    evalCostUsd: Math.round(evalCostUsd * 100) / 100,
    subtotalUsd: Math.round(subtotalUsd * 100) / 100,
    academicCreditUsd,
    totalUsd,
    isFullyCoveredByAcademicTier: input.isAcademic === true && totalUsd === 0,
  };
}

export interface PricingTierDisplay {
  name: string;
  gpuMinuteRate: string;
  perEvalRun: string;
  notes: string[];
}

export function getPricingTiers(): PricingTierDisplay[] {
  const rate = effectiveGpuMinuteRate();
  return [
    {
      name: "Standard",
      gpuMinuteRate: `$${rate.toFixed(2)}/GPU-min`,
      perEvalRun: `$${PRICING.perEvalRunUsd.toFixed(2)}/run`,
      notes: [
        "Pay-as-you-go for robotics labs",
        "JSON certificate with compound excess + knob map",
        "Typical stack config: 12 GPU-min, ~$30/run",
      ],
    },
    {
      name: "Academic",
      gpuMinuteRate: `$${(rate * (1 - PRICING.academicGpuDiscount)).toFixed(2)}/GPU-min after free tier`,
      perEvalRun: `$${(PRICING.perEvalRunUsd * (1 - PRICING.academicEvalDiscount)).toFixed(2)}/run after free tier`,
      notes: [
        `${PRICING.academicFreeGpuMinutesPerMonth} GPU-min/month free (.edu)`,
        `${PRICING.academicFreeEvalRunsPerMonth} eval runs/month free`,
        "50% discount on billable usage beyond free tier",
      ],
    },
    {
      name: "Department",
      gpuMinuteRate: "Custom committed rate",
      perEvalRun: "Volume pricing",
      notes: [
        "Reserved GPU blocks for semester-long studies",
        "SSO + shared lab billing",
        "Contact for robotics department pilots",
      ],
    },
  ];
}
