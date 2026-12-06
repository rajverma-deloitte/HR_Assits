import { useCallback, useEffect, useState } from "react";
import { apiFetch, responseError } from "../lib/api";
import { Badge, Card } from "../components/ui";

type DashboardData = {
  metrics: { total: number; answered: number; failed: number; escalated: number; last_7_days: number };
  recent: Array<{
    id: string;
    employee_name: string;
    email: string;
    query: string;
    intent: string | null;
    status: "processing" | "answered" | "failed";
    escalation_reason: string | null;
    created_at: string;
  }>;
  intents: Array<{ intent: string; count: number }>;
};

const emptyData: DashboardData = {
  metrics: { total: 0, answered: 0, failed: 0, escalated: 0, last_7_days: 0 },
  recent: [],
  intents: [],
};

export default function Dashboard({ onNavigate }: { onNavigate: (page: string) => void }) {
  const [data, setData] = useState(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiFetch("/admin/dashboard");
      if (!response.ok) throw new Error(await responseError(response));
      setData(await response.json() as DashboardData);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load dashboard data.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const { metrics } = data;
  const successRate = metrics.total ? `${Math.round(metrics.answered / metrics.total * 100)}%` : "—";

  return (
    <div className="mx-auto max-w-7xl space-y-7 px-5 py-8 lg:px-10">
      <header className="flex flex-col gap-5 border-b border-[#e2e7e0] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-xs font-semibold uppercase text-[#57713d]">People operations</div>
          <h1 className="mt-1 text-2xl font-semibold text-black">HR dashboard</h1>
          <p className="mt-2 text-sm text-[#687069]">Employee questions and HR escalations</p>
        </div>
        <button onClick={() => void refresh()} disabled={loading} className="rounded-md border border-[#d6ddd2] bg-white px-4 py-2 text-sm font-medium text-black hover:bg-[#f1f5ee] disabled:opacity-50">
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </header>

      {error && <div role="alert" className="flex items-center justify-between gap-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
        <span>{error}</span><button onClick={() => void refresh()} className="font-semibold underline">Try again</button>
      </div>}

      <section aria-label="HR request metrics" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          { label: "HR requests", value: loading ? "…" : metrics.total.toLocaleString(), detail: `${metrics.last_7_days} in the last 7 days`, background: "bg-white" },
          { label: "Answered", value: loading ? "…" : successRate, detail: `${metrics.answered} completed`, background: "bg-white" },
          { label: "HR review", value: loading ? "…" : metrics.escalated.toLocaleString(), detail: "Confidential specialist follow-up", background: "bg-white" },
          { label: "Failed", value: loading ? "…" : metrics.failed.toLocaleString(), detail: "Requests needing retry", background: "bg-white" },
        ].map((metric) => (
          <Card key={metric.label} className={`rounded-md border border-[#e2e7e0] p-5 ${metric.background}`}>
            <p className="text-sm text-black">{metric.label}</p>
            <p className="mt-3 text-3xl font-light text-black">{metric.value}</p>
            <p className="mt-1 text-xs text-black/60">{metric.detail}</p>
          </Card>
        ))}
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(260px,1fr)]">
        <section className="overflow-hidden border-t border-[#e2e7e0]">
          <div className="flex items-center justify-between border-b border-figma-hairline-soft px-5 py-4">
            <div>
              <h2 className="text-sm font-semibold text-black">Recent employee requests</h2>
              <p className="mt-1 text-xs text-black/55">Latest requests saved to the HR activity database</p>
            </div>
            <button onClick={() => onNavigate("employees")} className="text-sm text-black hover:underline">Agent chat</button>
          </div>
          {loading && <p className="px-5 py-8 text-sm text-black/60">Loading requests...</p>}
          {!loading && !error && data.recent.length === 0 && (
            <div className="px-5 py-10 text-center">
              <p className="font-medium text-black">No HR requests yet</p>
              <p className="mt-1 text-sm text-black/60">New employee conversations will appear here.</p>
            </div>
          )}
          {!loading && data.recent.length > 0 && (
            <div className="divide-y divide-figma-hairline-soft">
              {data.recent.map((item) => (
                <article key={item.id} className="grid gap-3 px-5 py-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-black/55">{item.id.slice(0, 8).toUpperCase()}</span>
                      <span className="text-xs text-black/55">{item.employee_name} · {item.email}</span>
                    </div>
                    <p className="mt-2 truncate text-sm text-black" title={item.query}>{item.query}</p>
                    <p className="mt-1 text-xs text-black/55">{item.intent || "Unclassified"} · {new Date(item.created_at).toLocaleString()}</p>
                    {item.escalation_reason && <p className="mt-1 text-xs text-amber-800">
                      Escalated: {item.escalation_reason}{" "}
                      <button onClick={() => onNavigate("cases")} className="font-semibold underline">Open in escalated cases</button>
                    </p>}
                  </div>
                  <Badge variant={item.status === "answered" ? "success" : item.status === "failed" ? "danger" : "info"}>{item.status}</Badge>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="border-t border-[#e2e7e0] p-5">
          <h2 className="text-sm font-semibold text-black">Top HR topics</h2>
          <p className="mt-1 text-xs text-black/55">Based on saved employee requests</p>
          {data.intents.length === 0 ? (
            <p className="py-8 text-sm text-black/55">{loading ? "Loading..." : "Intent data will appear after the first request."}</p>
          ) : (
            <ul className="mt-6 space-y-5">
              {data.intents.map((intent) => {
                const maxCount = data.intents[0]?.count || 1;
                return <li key={intent.intent}>
                  <div className="mb-2 flex justify-between gap-3 text-sm">
                    <span className="truncate text-black">{intent.intent}</span><span className="text-black/60">{intent.count}</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-figma-soft">
                    <div className="h-full rounded-full bg-black" style={{ width: `${Math.max(4, intent.count / maxCount * 100)}%` }} />
                  </div>
                </li>;
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
