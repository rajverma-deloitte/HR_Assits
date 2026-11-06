import { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch, responseError } from "../lib/api";

type CustomerQuery = {
  id: string;
  query: string;
  response: string | null;
  intent: string | null;
  escalation_reason: string | null;
  status: "processing" | "answered" | "failed";
  created_at: string;
};

const statusStyles: Record<CustomerQuery["status"], string> = {
  processing: "bg-figma-cream text-black",
  answered: "bg-figma-mint text-black",
  failed: "bg-red-50 text-red-800",
};

export default function MyTickets({ onNavigate }: { onNavigate: (page: string) => void }) {
  const [queries, setQueries] = useState<CustomerQuery[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiFetch("/customer/queries");
      if (!response.ok) throw new Error(await responseError(response));
      const result = await response.json() as { queries: CustomerQuery[] };
      setQueries(result.queries);
      setSelectedId((current) => result.queries.some((query) => query.id === current) ? current : result.queries[0]?.id ?? null);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to load your support history.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  const selected = useMemo(() => queries.find((query) => query.id === selectedId) ?? null, [queries, selectedId]);
  const processing = queries.filter((query) => query.status === "processing").length;
  const answered = queries.filter((query) => query.status === "answered").length;

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-6 py-12 lg:px-12 lg:py-16">
      <header className="editorial-section flex flex-col gap-6 bg-figma-lilac sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="editorial-eyebrow mb-3">Support history</div>
          <h1 className="editorial-page-title text-black">My Tickets</h1>
          <p className="mt-3 text-lg font-light text-black">Your submitted support requests and responses</p>
        </div>
        <button onClick={() => onNavigate("chat")} className="rounded-full bg-black px-5 py-2.5 text-sm font-medium text-white hover:bg-black/80">Start a conversation</button>
      </header>

      {error && <div role="alert" className="flex items-center justify-between gap-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
        <span>{error}</span><button onClick={() => void refresh()} className="font-semibold underline">Try again</button>
      </div>}

      <section aria-label="Request summary" className="grid grid-cols-3 gap-3">
        {[["Total requests", queries.length, "bg-figma-lilac"], ["In progress", processing, "bg-figma-cream"], ["Answered", answered, "bg-figma-mint"]].map(([label, value, surface]) => (
          <div key={String(label)} className={`${surface} rounded-lg px-4 py-5 text-center sm:px-5`}>
            <div className="mb-1 text-3xl font-light text-black">{loading ? "…" : value}</div>
            <div className="font-mono text-[10px] uppercase tracking-wider text-black sm:text-xs">{label}</div>
          </div>
        ))}
      </section>

      {loading ? <p className="py-12 text-center text-sm text-black/60">Loading your requests...</p> : queries.length === 0 ? (
        <div className="rounded-lg border border-figma-hairline bg-white px-6 py-12 text-center">
          <h2 className="text-lg font-semibold text-black">No requests yet</h2>
          <p className="mt-2 text-sm text-black/60">Start a support conversation and it will be saved here.</p>
          <button onClick={() => onNavigate("chat")} className="mt-5 rounded-full bg-black px-5 py-2.5 text-sm font-medium text-white">Chat with support</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
          <section aria-label="Support request list" className="space-y-3 lg:col-span-2">
            {queries.map((query) => (
              <button key={query.id} onClick={() => setSelectedId(query.id)} className={`w-full rounded-lg border p-5 text-left transition-colors ${selectedId === query.id ? "border-black bg-figma-lilac" : "border-figma-hairline bg-white hover:border-black"}`}>
                <div className="flex items-start justify-between gap-3">
                  <span className="line-clamp-2 text-sm font-medium text-black">{query.query}</span>
                  <span className={`shrink-0 rounded-full px-2 py-1 text-xs capitalize ${statusStyles[query.status]}`}>{query.status}</span>
                </div>
                <p className="mt-3 text-xs text-black/55">{query.intent || "Support request"} · {new Date(query.created_at).toLocaleString()}</p>
              </button>
            ))}
          </section>

          <section aria-label="Support request details" className="min-h-72 overflow-hidden rounded-lg border border-figma-hairline bg-white lg:col-span-3">
            {selected && <>
              <div className="border-b border-figma-hairline-soft px-6 py-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-lg font-semibold text-black">Request details</h2>
                  <span className="font-mono text-xs text-black/55">{selected.id.slice(0, 12).toUpperCase()}</span>
                </div>
                <p className="mt-2 text-xs text-black/55">{new Date(selected.created_at).toLocaleString()} · {selected.intent || "Unclassified"}</p>
              </div>
              <div className="space-y-5 p-6">
                <div>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-black/60">Your message</h3>
                  <p className="whitespace-pre-wrap rounded-lg bg-figma-soft p-4 text-sm leading-6 text-black">{selected.query}</p>
                </div>
                <div>
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-black/60">Support response</h3>
                  <p className="whitespace-pre-wrap rounded-lg border border-figma-hairline-soft p-4 text-sm leading-6 text-black">
                    {selected.status === "processing" ? "Your request is still processing." : selected.response || (selected.status === "failed" ? "We could not process this request. Please start a new conversation or try again." : "No response is available.")}
                  </p>
                </div>
                {selected.escalation_reason && <p className="rounded-lg bg-figma-cream p-4 text-sm text-black">A specialist may need to help: {selected.escalation_reason}</p>}
              </div>
            </>}
          </section>
        </div>
      )}
    </div>
  );
}
