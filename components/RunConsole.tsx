"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Certificate, RunStatus } from "@/lib/types";

const DEFAULT_YAML = `lab: usc-robotics
modules:
  - perception
  - state_estimation
  - planning
  - control
knobs:
  perception_noise: 0.12
  planner_horizon: 0.45
  control_gain: 0.38
gpu_minutes: 12
eval_seeds: 3
`;

interface RunResponse {
  id: string;
  status: RunStatus;
  cost_usd: number;
  gpu_minutes: number;
  is_academic: boolean;
  certificate: Certificate | null;
  error: string | null;
  created_at: string;
  completed_at: string | null;
}

interface UsageResponse {
  total_runs: number;
  completed_runs: number;
  total_gpu_minutes: number;
  total_billed_usd: number;
  academic_runs: number;
}

export default function RunConsole() {
  const [yaml, setYaml] = useState(DEFAULT_YAML);
  const [isAcademic, setIsAcademic] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [runId, setRunId] = useState<string | null>(null);
  const [run, setRun] = useState<RunResponse | null>(null);
  const [usage, setUsage] = useState<UsageResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchUsage = useCallback(async () => {
    try {
      const res = await fetch("/api/usage");
      if (res.ok) setUsage(await res.json());
    } catch {
      /* non-critical */
    }
  }, []);

  useEffect(() => {
    fetchUsage();
  }, [fetchUsage]);

  const pollRun = useCallback(
    (id: string) => {
      if (pollRef.current) clearInterval(pollRef.current);

      const poll = async () => {
        const res = await fetch(`/api/runs/${id}`);
        if (!res.ok) return;
        const data: RunResponse = await res.json();
        setRun(data);

        if (data.status === "completed" || data.status === "failed") {
          if (pollRef.current) clearInterval(pollRef.current);
          fetchUsage();
        }
      };

      poll();
      pollRef.current = setInterval(poll, 1200);
    },
    [fetchUsage]
  );

  useEffect(() => {
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setRun(null);
    setRunId(null);

    try {
      const res = await fetch("/api/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ config_yaml: yaml, is_academic: isAcademic }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Submit failed");
        return;
      }

      setRunId(data.id);
      pollRun(data.id);
    } catch {
      setError("Network error");
    } finally {
      setSubmitting(false);
    }
  }

  function downloadCertificate() {
    if (!run?.certificate) return;
    const blob = new Blob([JSON.stringify(run.certificate, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `benchhost-certificate-${run.id.slice(0, 8)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <section className="console-section" id="console">
      <p className="section-label">Run console</p>

      <div className="console-grid">
        <form onSubmit={handleSubmit}>
          <div className="panel">
            <div className="panel-header">stack config.yaml</div>
            <div className="panel-body">
              <textarea
                className="yaml-input"
                value={yaml}
                onChange={(e) => setYaml(e.target.value)}
                spellCheck={false}
              />
              <div className="form-row">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={isAcademic}
                    onChange={(e) => setIsAcademic(e.target.checked)}
                  />
                  Academic tier (.edu)
                </label>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={submitting}
                >
                  {submitting ? "Queuing…" : "Submit run"}
                </button>
              </div>
              {error && (
                <p style={{ color: "#fca5a5", fontSize: "0.85rem", marginTop: "0.75rem" }}>
                  {error}
                </p>
              )}
            </div>
          </div>
        </form>

        <div className="panel">
          <div className="panel-header">run status</div>
          <div className="panel-body">
            {!runId && !run && (
              <p className="empty-state">Submit a stack config to queue a benchmark run.</p>
            )}
            {(runId || run) && (
              <>
                <span className={`status-badge status-${run?.status ?? "queued"}`}>
                  {run?.status ?? "queued"}
                </span>
                <div className="result-meta">
                  <span>
                    Run ID: <strong className="mono">{runId}</strong>
                  </span>
                  {run && (
                    <>
                      <span>
                        Cost: <strong>${run.cost_usd.toFixed(2)}</strong> ·{" "}
                        {run.gpu_minutes} GPU-min
                      </span>
                      {run.completed_at && (
                        <span>
                          Completed: <strong>{new Date(run.completed_at).toLocaleString()}</strong>
                        </span>
                      )}
                    </>
                  )}
                </div>

                {run?.status === "completed" && run.certificate && (
                  <>
                    <p style={{ fontSize: "0.85rem", marginBottom: "0.5rem" }}>
                      Compound excess:{" "}
                      <strong className="mono" style={{ color: "var(--success)" }}>
                        {run.certificate.compound_excess}
                      </strong>
                    </p>
                    <pre className="certificate-preview">
                      {JSON.stringify(run.certificate, null, 2)}
                    </pre>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={downloadCertificate}
                    >
                      Download JSON certificate
                    </button>
                  </>
                )}

                {run?.status === "failed" && run.error && (
                  <p style={{ color: "#fca5a5", fontSize: "0.85rem" }}>{run.error}</p>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {usage && (
        <div className="usage-bar">
          <div className="usage-stat">
            <div className="label">Runs this month</div>
            <div className="value">{usage.total_runs}</div>
          </div>
          <div className="usage-stat">
            <div className="label">Completed</div>
            <div className="value">{usage.completed_runs}</div>
          </div>
          <div className="usage-stat">
            <div className="label">GPU-minutes</div>
            <div className="value">{usage.total_gpu_minutes}</div>
          </div>
          <div className="usage-stat">
            <div className="label">Billed (USD)</div>
            <div className="value">${usage.total_billed_usd.toFixed(2)}</div>
          </div>
          <div className="usage-stat">
            <div className="label">Academic runs</div>
            <div className="value">{usage.academic_runs}</div>
          </div>
        </div>
      )}
    </section>
  );
}
