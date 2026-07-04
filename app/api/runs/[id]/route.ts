import { NextRequest, NextResponse } from "next/server";
import { getRunById } from "@/lib/storage";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const run = await getRunById(id);

  if (!run) {
    return NextResponse.json({ error: "Run not found" }, { status: 404 });
  }

  return NextResponse.json({
    id: run.id,
    status: run.status,
    created_at: run.created_at,
    started_at: run.started_at,
    completed_at: run.completed_at,
    cost_usd: run.cost_usd,
    gpu_minutes: run.gpu_minutes,
    is_academic: run.is_academic,
    config: run.config,
    certificate: run.certificate ?? null,
    error: run.error ?? null,
  });
}
