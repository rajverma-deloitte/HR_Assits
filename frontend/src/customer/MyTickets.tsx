import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { ArrowUp, CheckCircle2, Clock3, Inbox, MessageSquareText, RefreshCw, UserRound } from "lucide-react";
import { apiFetch, responseError } from "../lib/api";

type CaseStatus = "open" | "in_progress" | "resolved";

type CaseMessage = {
  id: string;
  body: string;
  author_role: "hr" | "employee";
  author_name: string | null;
  created_at: string;
};

type EmployeeRequest = {
  id: string;
  query: string;
  response: string | null;
  intent: string | null;
  escalation_reason: string | null;
  status: "processing" | "answered" | "failed";
  created_at: string;
  case_status?: CaseStatus | null;
  assigned_admin_name?: string | null;
  case_messages?: CaseMessage[];
};

type DisplayStatus = "processing" | "answered" | "failed" | CaseStatus;

const statusMeta: Record<DisplayStatus, { label: string; pill: string; dot: string }> = {
  processing: { label: "Processing", pill: "bg-[#f1f3f0] text-[#464e47]", dot: "bg-[#9aa39a]" },
  answered: { label: "Answered", pill: "bg-[#eef6e3] text-[#3b5a12]", dot: "bg-[#86bc25]" },
  failed: { label: "Failed", pill: "bg-[#fdeeee] text-[#9b2424]", dot: "bg-[#d64545]" },
  open: { label: "Waiting for HR", pill: "bg-[#fff6e0] text-[#7a5300]", dot: "bg-[#e0a100]" },
  in_progress: { label: "With HR", pill: "bg-[#e7f4ec] text-[#1d5e34]", dot: "bg-[#26890d]" },
  resolved: { label: "Resolved", pill: "bg-[#1a1e19] text-white", dot: "bg-[#1a1e19]" },
};

function displayStatus(request: EmployeeRequest): DisplayStatus {
  if (request.escalation_reason && request.case_status) return request.case_status;
  return request.status;
}

function formatDate(value: string) {
  return new Date(value).toLocaleString([], { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

function StatusPill({ status }: { status: DisplayStatus }) {
  const meta = statusMeta[status];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${meta.pill}`}>
      <span className={`size-1.5 rounded-full ${status === "resolved" ? "bg-[#86bc25]" : meta.dot}`} aria-hidden="true" />
      {meta.label}
    </span>
  );
}

const steps: Array<{ id: CaseStatus; label: string }> = [
  { id: "open", label: "Escalated" },
  { id: "in_progress", label: "With HR specialist" },
  { id: "resolved", label: "Resolved" },
];

function CaseProgress({ status }: { status: CaseStatus }) {
  const current = steps.findIndex((step) => step.id === status);
  return (
    <ol aria-label="Case progress" className="grid grid-cols-3 gap-2">
      {steps.map((step, index) => {
        const done = index <= current;
        return (
          <li key={step.id} aria-current={index === current ? "step" : undefined}>
            <div className={`h-1 rounded-full transition-colors duration-500 ${done ? "bg-[#86bc25]" : "bg-[#e2e7e0]"}`} />
            <p className={`mt-2 text-xs ${done ? "font-semibold text-[#1a1e19]" : "text-[#8a928a]"}`}>{step.label}</p>
          </li>
        );
      })}
    </ol>
  );
}

function ListSkeleton() {
  return (
    <div className="divide-y divide-[#eef1ec]" aria-hidden="true">
      {[0, 1, 2].map((item) => (
        <div key={item} className="animate-pulse space-y-3 px-5 py-4">
          <div className="h-3 w-3/4 rounded bg-[#eef1ec]" />
          <div className="h-3 w-1/3 rounded bg-[#eef1ec]" />
        </div>
      ))}
    </div>
  );
}

export default function MyRequests({ onNavigate }: { onNavigate: (page: string) => void }) {
  const [requests, setRequests] = useState<EmployeeRequest[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reply, setReply] = useState("");
  const [sending, setSending] = useState(false);
  const [replyError, setReplyError] = useState("");

  const refresh = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    setError("");
    try {
      const response = await apiFetch("/employee/requests");
      if (!response.ok) throw new Error(await responseError(response));
      const result = await response.json() as { requests: EmployeeRequest[] };
      setRequests(result.requests);
      setSelectedId((current) => result.requests.some((item) => item.id === current) ? current : result.requests[0]?.id ?? null);
    } catch (reason) {
      if (!quiet) setError(reason instanceof Error ? reason.message : "Unable to load your HR requests.");
    } finally {
      if (!quiet) setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const selected = useMemo(() => requests.find((item) => item.id === selectedId) ?? null, [requests, selectedId]);
  const activeCase = Boolean(selected?.escalation_reason && selected.case_status && selected.case_status !== "resolved");

  // Keep an active HR case up to date so replies appear without a manual refresh.
  useEffect(() => {
    if (!activeCase) return;
    const timer = window.setInterval(() => { void refresh(true); }, 8000);
    return () => window.clearInterval(timer);
  }, [activeCase, refresh]);

  const counts = useMemo(() => {
    const statuses = requests.map(displayStatus);
    return {
      total: requests.length,
      waiting: statuses.filter((status) => status === "open").length,
      withHr: statuses.filter((status) => status === "in_progress").length,
      completed: statuses.filter((status) => status === "answered" || status === "resolved").length,
    };
  }, [requests]);

  async function sendReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = reply.trim();
    if (!selected || !text || sending) return;
    setSending(true);
    setReplyError("");
    try {
      const response = await apiFetch(`/employee/cases/${encodeURIComponent(selected.id)}/messages`, {
        method: "POST",
        body: JSON.stringify({ message: text }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      setReply("");
      await refresh(true);
    } catch (reason) {
      setReplyError(reason instanceof Error ? reason.message : "Your message could not be sent.");
    } finally {
      setSending(false);
    }
  }

  const metrics = [
    { label: "Total requests", value: counts.total, icon: Inbox },
    { label: "Waiting for HR", value: counts.waiting, icon: Clock3 },
    { label: "With HR", value: counts.withHr, icon: UserRound },
    { label: "Completed", value: counts.completed, icon: CheckCircle2 },
  ];

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-5 py-8 lg:px-10">
      <header className="flex flex-col gap-5 border-b border-[#e2e7e0] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="mb-3 block h-1 w-10 bg-[#86bc25]" aria-hidden="true" />
          <p className="text-xs font-semibold uppercase tracking-wide text-[#57713d]">Employee services</p>
          <h1 className="mt-1 text-2xl font-semibold text-[#1a1e19]">My requests</h1>
          <p className="mt-1.5 text-sm text-[#687069]">Track your HR questions and talk to HR about escalated cases.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => void refresh()} disabled={loading}
            className="inline-flex h-10 items-center gap-2 rounded-md border border-[#d6ddd2] bg-white px-4 text-sm font-medium text-[#1a1e19] transition-colors hover:bg-[#f1f5ee] disabled:opacity-50">
            <RefreshCw size={15} className={loading ? "animate-spin" : ""} aria-hidden="true" />Refresh
          </button>
          <button type="button" onClick={() => onNavigate("chat")}
            className="inline-flex h-10 items-center gap-2 rounded-md bg-[#1a1e19] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#303a2d]">
            <MessageSquareText size={15} aria-hidden="true" />Ask HR
          </button>
        </div>
      </header>

      {error && (
        <div role="alert" className="flex items-center justify-between gap-4 rounded-md border border-[#f0c9c9] bg-[#fff5f5] px-4 py-3 text-sm text-[#9b2424]">
          <span>{error}</span>
          <button type="button" onClick={() => void refresh()} className="font-semibold underline underline-offset-4">Try again</button>
        </div>
      )}

      <section aria-label="Request summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {metrics.map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-md border border-[#e2e7e0] bg-white p-4">
            <div className="flex items-center justify-between text-[#687069]">
              <span className="text-sm">{label}</span>
              <Icon size={16} aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-semibold text-[#1a1e19]">{loading ? "–" : value}</p>
          </div>
        ))}
      </section>

      {!loading && !error && requests.length === 0 ? (
        <div className="rounded-md border border-[#e2e7e0] bg-white px-6 py-14 text-center">
          <div className="mx-auto flex size-12 items-center justify-center rounded-md bg-[#eef6e3] text-[#3b5a12]"><Inbox size={22} aria-hidden="true" /></div>
          <h2 className="mt-4 text-base font-semibold text-[#1a1e19]">No requests yet</h2>
          <p className="mt-1 text-sm text-[#687069]">Questions you ask the HR assistant will appear here.</p>
          <button type="button" onClick={() => onNavigate("chat")} className="mt-5 h-10 rounded-md bg-[#86bc25] px-5 text-sm font-semibold text-black transition-colors hover:bg-[#78a920]">Ask HR</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(300px,2fr)_minmax(0,3fr)]">
          <section aria-label="HR request list" className="overflow-hidden rounded-md border border-[#e2e7e0] bg-white lg:self-start">
            <div className="border-b border-[#eef1ec] px-5 py-3.5">
              <h2 className="text-sm font-semibold text-[#1a1e19]">Your requests</h2>
            </div>
            {loading ? <ListSkeleton /> : (
              <ul className="max-h-[640px] divide-y divide-[#eef1ec] overflow-y-auto">
                {requests.map((item) => {
                  const isSelected = selectedId === item.id;
                  return (
                    <li key={item.id}>
                      <button type="button" onClick={() => { setSelectedId(item.id); setReply(""); setReplyError(""); }} aria-current={isSelected ? "true" : undefined}
                        className={`w-full border-l-[3px] px-5 py-4 text-left transition-colors ${isSelected ? "border-[#86bc25] bg-[#f6faef]" : "border-transparent hover:bg-[#f7f8f6]"}`}>
                        <div className="flex items-start justify-between gap-3">
                          <span className="line-clamp-2 text-sm font-medium leading-5 text-[#1a1e19]">{item.query}</span>
                          <StatusPill status={displayStatus(item)} />
                        </div>
                        <p className="mt-2 text-xs text-[#687069]">{item.intent || "HR request"} · {formatDate(item.created_at)}</p>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section aria-label="HR request details" className="min-h-80 overflow-hidden rounded-md border border-[#e2e7e0] bg-white">
            {!selected ? (
              <p className="px-6 py-14 text-center text-sm text-[#687069]">{loading ? "Loading..." : "Select a request to see the details."}</p>
            ) : (
              <div key={selected.id} className="animate-[fadeIn_200ms_ease-out]">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#eef1ec] px-6 py-5">
                  <div className="min-w-0">
                    <h2 className="text-base font-semibold text-[#1a1e19]">Request details</h2>
                    <p className="mt-1 text-xs text-[#687069]">
                      <span className="font-mono">{selected.id.slice(0, 8).toUpperCase()}</span> · {formatDate(selected.created_at)} · {selected.intent || "Unclassified"}
                    </p>
                  </div>
                  <StatusPill status={displayStatus(selected)} />
                </div>

                <div className="space-y-6 p-6">
                  {selected.escalation_reason && selected.case_status && (
                    <div className="space-y-4 rounded-md border border-[#e2e7e0] bg-[#f7f8f6] p-4">
                      <CaseProgress status={selected.case_status} />
                      <p className="text-sm text-[#464e47]">
                        {selected.case_status === "open" && "Your request is waiting for an HR specialist. You can add details below."}
                        {selected.case_status === "in_progress" && `${selected.assigned_admin_name || "An HR specialist"} is working on your request.`}
                        {selected.case_status === "resolved" && `${selected.assigned_admin_name || "HR"} resolved this request.`}
                      </p>
                    </div>
                  )}

                  <div>
                    <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#687069]">Your message</h3>
                    <p className="whitespace-pre-wrap rounded-md bg-[#1a1e19] p-4 text-sm leading-6 text-white">{selected.query}</p>
                  </div>

                  <div>
                    <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[#687069]">HR assistant answer</h3>
                    <p className="whitespace-pre-wrap rounded-md border border-[#e2e7e0] p-4 text-sm leading-6 text-[#2a302a]">
                      {selected.status === "processing"
                        ? "Your request is still processing."
                        : selected.response || (selected.status === "failed" ? "We could not process this request. Please try again from the chat." : "No answer is available.")}
                    </p>
                  </div>

                  {selected.escalation_reason && (
                    <div>
                      <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-[#687069]">Conversation with HR</h3>
                      {(selected.case_messages ?? []).length === 0 ? (
                        <p className="rounded-md border border-dashed border-[#d6ddd2] px-4 py-5 text-center text-sm text-[#687069]">No messages yet. HR will reply here.</p>
                      ) : (
                        <ul className="space-y-3" aria-live="polite">
                          {(selected.case_messages ?? []).map((message) => {
                            const fromHr = message.author_role === "hr";
                            return (
                              <li key={message.id} className={`flex ${fromHr ? "justify-start" : "justify-end"}`}>
                                <div className={`max-w-[85%] rounded-md px-4 py-3 ${fromHr ? "border border-[#dbe8c6] bg-[#f6faef] text-[#1a1e19]" : "bg-[#1a1e19] text-white"}`}>
                                  <p className={`mb-1 text-xs font-semibold ${fromHr ? "text-[#3b5a12]" : "text-white/70"}`}>{fromHr ? message.author_name || "HR specialist" : "You"}</p>
                                  <p className="whitespace-pre-wrap text-sm leading-6">{message.body}</p>
                                  <p className={`mt-1.5 text-[11px] ${fromHr ? "text-[#687069]" : "text-white/60"}`}>{formatDate(message.created_at)}</p>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}

                      {selected.case_status && selected.case_status !== "resolved" && (
                        <form onSubmit={(event) => void sendReply(event)} className="mt-4">
                          <label htmlFor="hr-case-reply" className="sr-only">Message HR</label>
                          <div className="flex items-end gap-2 rounded-md border border-[#d6ddd2] bg-white p-2 transition-colors focus-within:border-[#86bc25] focus-within:ring-2 focus-within:ring-[#86bc25]/20">
                            <textarea id="hr-case-reply" rows={2} maxLength={4000} value={reply} onChange={(event) => setReply(event.target.value)}
                              placeholder="Write a message to HR..." className="min-h-10 flex-1 resize-none border-0 bg-transparent px-2 py-1.5 text-sm text-[#1a1e19] outline-none placeholder:text-[#8a928a]" />
                            <button type="submit" disabled={sending || !reply.trim()} aria-label="Send message to HR" title="Send message to HR"
                              className="flex size-10 shrink-0 items-center justify-center rounded-md bg-[#86bc25] text-black transition-colors hover:bg-[#78a920] disabled:opacity-40">
                              <ArrowUp size={18} aria-hidden="true" />
                            </button>
                          </div>
                          {replyError && <p role="alert" className="mt-2 text-sm text-[#9b2424]">{replyError}</p>}
                        </form>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
