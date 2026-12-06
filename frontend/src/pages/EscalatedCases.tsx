import { useCallback, useEffect, useState } from "react";
import { apiFetch, responseError } from "../lib/api";
import { Badge } from "../components/ui";

export type CaseStatus = "open" | "in_progress" | "resolved";

type CaseMessage = { id: string; body: string; author_role: "hr" | "employee"; author_name: string | null; created_at: string };

type EscalatedCase = {
  id: string;
  query: string;
  ai_response: string | null;
  intent: string | null;
  escalation_reason: string;
  created_at: string;
  employee_name: string;
  employee_email: string;
  case_status: CaseStatus;
  assigned_admin_id: string | null;
  assigned_admin_name: string | null;
  assigned_at: string | null;
  resolved_at: string | null;
  message_count: number;
  messages?: CaseMessage[];
};

type Filter = CaseStatus | "all";

const filters: Array<{ id: Filter; label: string }> = [
  { id: "open", label: "Open" },
  { id: "in_progress", label: "In progress" },
  { id: "resolved", label: "Resolved" },
  { id: "all", label: "All" },
];

const statusLabels: Record<CaseStatus, string> = { open: "Open", in_progress: "In progress", resolved: "Resolved" };
const statusVariants: Record<CaseStatus, "warning" | "info" | "outline"> = { open: "warning", in_progress: "info", resolved: "outline" };

export default function EscalatedCases({ currentAdminId }: { currentAdminId: string }) {
  const [filter, setFilter] = useState<Filter>("open");
  const [cases, setCases] = useState<EscalatedCase[]>([]);
  const [selected, setSelected] = useState<EscalatedCase | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reply, setReply] = useState("");
  const [resolutionNote, setResolutionNote] = useState("");

  const loadCase = useCallback(async (caseId: string) => {
    setError("");
    try {
      const response = await apiFetch(`/admin/cases/${encodeURIComponent(caseId)}`);
      if (!response.ok) throw new Error(await responseError(response));
      setSelected(await response.json() as EscalatedCase);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load the case.");
    }
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const query = filter === "all" ? "" : `?status=${filter}`;
      const response = await apiFetch(`/admin/cases${query}`);
      if (!response.ok) throw new Error(await responseError(response));
      const result = await response.json() as { cases: EscalatedCase[] };
      setCases(result.cases);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load escalated cases.");
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => { void refresh(); }, [refresh]);

  async function runAction(path: string, body?: object) {
    if (!selected) return;
    setBusy(true);
    setError("");
    try {
      const response = await apiFetch(`/admin/cases/${encodeURIComponent(selected.id)}/${path}`, {
        method: "POST",
        body: JSON.stringify(body ?? {}),
      });
      if (!response.ok) throw new Error(await responseError(response));
      setSelected(await response.json() as EscalatedCase);
      return true;
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The action could not be completed.");
      await loadCase(selected.id);
      return false;
    } finally {
      setBusy(false);
      void refresh();
    }
  }

  async function sendReply() {
    if (!reply.trim()) return;
    if (await runAction("reply", { message: reply.trim() })) setReply("");
  }

  async function resolve() {
    if (await runAction("resolve", { note: resolutionNote.trim() || null })) setResolutionNote("");
  }

  const ownsCase = selected?.case_status === "in_progress" && selected.assigned_admin_id === currentAdminId;

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-5 py-8 lg:px-10">
      <header className="flex flex-col gap-5 border-b border-[#e2e7e0] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="text-xs font-semibold uppercase text-[#57713d]">HR review</div>
          <h1 className="mt-1 text-2xl font-semibold text-black">Escalated cases</h1>
          <p className="mt-2 text-sm text-[#687069]">Take an escalated employee request, reply to the employee, and resolve it.</p>
        </div>
        <button onClick={() => void refresh()} disabled={loading} className="rounded-md border border-[#d6ddd2] bg-white px-4 py-2 text-sm font-medium text-black hover:bg-[#f1f5ee] disabled:opacity-50">
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </header>

      <div role="tablist" aria-label="Case status filter" className="flex flex-wrap gap-2">
        {filters.map((item) => (
          <button key={item.id} role="tab" aria-selected={filter === item.id} onClick={() => setFilter(item.id)}
            className={`rounded-md border px-3 py-1.5 text-sm font-medium ${filter === item.id ? "border-[#86bc25] bg-[#f1f7e8] text-black" : "border-[#d6ddd2] bg-white text-[#464e47] hover:bg-[#f1f5ee]"}`}>
            {item.label}
          </button>
        ))}
      </div>

      {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(280px,2fr)_minmax(0,3fr)]">
        <section aria-label="Escalated case list" className="overflow-hidden rounded-md border border-[#e2e7e0] bg-white">
          {loading && cases.length === 0 && <p className="px-5 py-8 text-sm text-black/60">Loading cases...</p>}
          {!loading && cases.length === 0 && (
            <div className="px-5 py-10 text-center">
              <p className="font-medium text-black">No cases here</p>
              <p className="mt-1 text-sm text-black/60">Escalated employee requests will appear here.</p>
            </div>
          )}
          <ul className="divide-y divide-[#eef1ec]">
            {cases.map((item) => (
              <li key={item.id}>
                <button onClick={() => void loadCase(item.id)} aria-current={selected?.id === item.id ? "true" : undefined}
                  className={`w-full px-5 py-4 text-left hover:bg-[#f7f8f6] ${selected?.id === item.id ? "bg-[#f1f7e8]" : ""}`}>
                  <div className="flex items-start justify-between gap-3">
                    <span className="min-w-0 truncate text-sm font-semibold text-black">{item.employee_name}</span>
                    <Badge variant={statusVariants[item.case_status]}>{statusLabels[item.case_status]}</Badge>
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm text-black/80">{item.query}</p>
                  <p className="mt-2 text-xs text-black/55">
                    {new Date(item.created_at).toLocaleString()}
                    {item.assigned_admin_name ? ` · ${item.assigned_admin_id === currentAdminId ? "You" : item.assigned_admin_name}` : ""}
                  </p>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section aria-label="Case details" className="min-h-80 rounded-md border border-[#e2e7e0] bg-white">
          {!selected ? (
            <p className="px-6 py-10 text-center text-sm text-black/60">Select a case to see the details.</p>
          ) : (
            <div className="space-y-5 p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold text-black">{selected.employee_name}</h2>
                  <p className="text-xs text-black/55">{selected.employee_email} · {selected.intent || "Unclassified"} · {selected.id.slice(0, 8).toUpperCase()}</p>
                </div>
                <Badge variant={statusVariants[selected.case_status]}>{statusLabels[selected.case_status]}</Badge>
              </div>

              <p className="rounded-md bg-amber-50 px-4 py-3 text-sm text-amber-900">Escalated: {selected.escalation_reason}</p>

              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-black/60">Employee message</h3>
                <p className="whitespace-pre-wrap rounded-md bg-[#f7f8f6] p-4 text-sm leading-6 text-black">{selected.query}</p>
              </div>
              {selected.ai_response && (
                <div>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-black/60">AI assistant response</h3>
                  <p className="whitespace-pre-wrap rounded-md border border-[#eef1ec] p-4 text-sm leading-6 text-black/80">{selected.ai_response}</p>
                </div>
              )}

              <div>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-black/60">Conversation with employee</h3>
                {(selected.messages ?? []).length === 0 ? (
                  <p className="text-sm text-black/55">No messages yet.</p>
                ) : (
                  <ul className="space-y-3">
                    {(selected.messages ?? []).map((message) => {
                      const fromHr = message.author_role === "hr";
                      return (
                        <li key={message.id} className={`flex ${fromHr ? "justify-end" : "justify-start"}`}>
                          <div className={`max-w-[85%] rounded-md px-4 py-3 ${fromHr ? "border border-[#dbe8c6] bg-[#f6faef]" : "bg-[#f1f3f0]"}`}>
                            <p className="mb-1 text-xs font-semibold text-black/70">{fromHr ? message.author_name || "HR" : selected.employee_name}</p>
                            <p className="whitespace-pre-wrap text-sm leading-6 text-black">{message.body}</p>
                            <p className="mt-1.5 text-xs text-black/55">{new Date(message.created_at).toLocaleString()}</p>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {selected.case_status === "open" && (
                <button onClick={() => void runAction("take")} disabled={busy}
                  className="rounded-md bg-[#86bc25] px-5 py-2.5 text-sm font-semibold text-black hover:bg-[#78a920] disabled:opacity-50">
                  {busy ? "Taking case..." : "Take case"}
                </button>
              )}

              {selected.case_status === "in_progress" && !ownsCase && (
                <p className="text-sm text-black/70">Assigned to {selected.assigned_admin_name || "another administrator"}.</p>
              )}

              {ownsCase && (
                <div className="space-y-4 border-t border-[#eef1ec] pt-5">
                  <div>
                    <label htmlFor="case-reply" className="mb-2 block text-sm font-medium text-black">Reply to employee</label>
                    <textarea id="case-reply" value={reply} onChange={(event) => setReply(event.target.value)} maxLength={4000} rows={4}
                      placeholder="Write your response to the employee..."
                      className="w-full rounded-md border border-[#d6ddd2] p-3 text-sm focus:border-black focus:outline-none" />
                    <button onClick={() => void sendReply()} disabled={busy || !reply.trim()}
                      className="mt-2 rounded-md bg-black px-5 py-2 text-sm font-medium text-white hover:bg-black/80 disabled:opacity-50">
                      Send reply
                    </button>
                  </div>
                  <div>
                    <label htmlFor="case-resolution" className="mb-2 block text-sm font-medium text-black">Resolution note (optional, shown to the employee)</label>
                    <input id="case-resolution" value={resolutionNote} onChange={(event) => setResolutionNote(event.target.value)} maxLength={4000}
                      className="w-full rounded-md border border-[#d6ddd2] p-3 text-sm focus:border-black focus:outline-none" />
                    <button onClick={() => void resolve()} disabled={busy}
                      className="mt-2 rounded-md border border-[#d6ddd2] bg-white px-5 py-2 text-sm font-medium text-black hover:bg-[#f1f5ee] disabled:opacity-50">
                      Resolve case
                    </button>
                  </div>
                </div>
              )}

              {selected.case_status === "resolved" && (
                <p className="text-sm text-black/70">
                  Resolved by {selected.assigned_admin_name || "HR"}{selected.resolved_at ? ` on ${new Date(selected.resolved_at).toLocaleString()}` : ""}.
                </p>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
