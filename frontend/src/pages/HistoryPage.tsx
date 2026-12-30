import { History, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { EmptyState } from "../components/ui/EmptyState";
import { PanelCard } from "../components/ui/PanelCard";
import { StatusBadge } from "../components/ui/StatusBadge";
import { fetchJobs, type SeparationJob } from "../services/api";

export function HistoryPage() {
  const [jobs, setJobs] = useState<SeparationJob[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    fetchJobs()
      .then((data) => {
        setJobs(data);
        setError(null);
      })
      .catch(() => {
        setError("FastAPI backend is not reachable on http://127.0.0.1:8000.");
      });
  };

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text-primary">
            History
          </h1>
          <p className="mt-1 text-sm text-text-secondary">
            Local AI processing jobs, observed timings, and VRAM metrics.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-lg border border-border-subtle bg-bg-card px-3 py-1.5 text-xs text-text-secondary hover:text-text-primary"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-lg border border-status-error/40 bg-status-error/10 px-4 py-3 text-xs text-status-error">
          {error}
        </div>
      )}

      {jobs.length === 0 ? (
        <EmptyState
          icon={History}
          badge="No Jobs Yet"
          title="No AI Processing History"
          description="Run a separation job in AI Separation to see its device, duration, and VRAM usage here."
        />
      ) : (
        <PanelCard title="Recent AI Jobs" subtitle={`${jobs.length} total`}>
          <div className="divide-y divide-border-subtle">
            {jobs.map((job) => (
              <div
                key={job.job_id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-semibold text-text-primary">
                      {job.model_name} ({job.mode})
                    </span>
                    <StatusBadge
                      label={job.status.toUpperCase()}
                      variant={
                        job.status === "completed"
                          ? "success"
                          : job.status === "failed" || job.status === "cancelled"
                          ? "error"
                          : "secondary"
                      }
                    />
                  </div>
                  <div className="mt-1 font-mono text-[11px] text-text-secondary">
                    {job.message}
                    {job.elapsed_sec !== null && ` • ${job.elapsed_sec}s`}
                    {job.peak_vram_mb !== null && ` • ${job.peak_vram_mb} MB VRAM`}
                  </div>
                </div>
                <span className="font-mono text-[11px] text-text-secondary">
                  {job.device_used?.toUpperCase() ?? job.device_requested.toUpperCase()}
                </span>
              </div>
            ))}
          </div>
        </PanelCard>
      )}
    </div>
  );
}
