import { FormEvent, useEffect, useRef, useState } from "react";
import { ArrowUp, MessageSquareText, Plus } from "lucide-react";
import { apiFetch, responseError } from "../lib/api";
import { LinkifiedText } from "../components/LinkifiedText";

type Message = { role: "user" | "assistant"; text: string };

export default function AdminChat() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const element = input.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, 160)}px`;
  }, [query]);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = query.trim();
    if (!text || busy) return;
    setQuery("");
    setError("");
    setMessages((previous) => [...previous, { role: "user", text }]);
    setBusy(true);
    try {
      const response = await apiFetch("/admin/chat", {
        method: "POST",
        body: JSON.stringify({ message: text, history: messages.slice(-12).map((message) => ({ role: message.role, text: message.text.slice(0, 4000) })) }),
      });
      if (!response.ok) throw new Error(await responseError(response));
      const payload = await response.json() as { answer: string };
      if (!payload.answer?.trim()) throw new Error("The assistant did not return an answer.");
      setMessages((previous) => [...previous, { role: "assistant", text: payload.answer }]);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Unable to process your request.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-7rem)] max-w-5xl flex-col px-4 py-6 sm:px-8 sm:py-9">
      <div className="flex items-start justify-between gap-4 border-b border-[#e2e7e0] pb-5">
        <div><p className="text-xs font-semibold uppercase text-[#57713d]">People operations</p><h1 className="mt-1 text-2xl font-semibold">Agent chat</h1></div>
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={() => { setMessages([]); setError(""); }} disabled={busy || messages.length === 0} title="New chat" className="flex min-h-10 items-center gap-2 rounded-md border border-[#dce2d9] bg-white px-3 text-sm font-medium disabled:opacity-40"><Plus size={16} />New chat</button>
        </div>
      </div>
      <div className="flex flex-1 flex-col py-6" aria-live="polite">
        {messages.length === 0 && <div className="mx-auto my-auto w-full max-w-xl py-16 text-center"><div className="mx-auto flex size-12 items-center justify-center rounded-md bg-[#e7f2d4] text-[#42620f]"><MessageSquareText size={22} /></div><h2 className="mt-5 text-xl font-semibold">How can I help?</h2><p className="mt-2 text-sm text-[#687069]">Ask about an employee or an HR question.</p></div>}
        <div className="space-y-5">
          {messages.map((message, index) => <div key={index} className={`flex ${message.role === "user" ? "justify-end" : "justify-start"}`}><div className={`max-w-[90%] whitespace-pre-wrap break-words rounded-md px-4 py-3 text-sm leading-6 sm:max-w-[80%] ${message.role === "user" ? "bg-[#1a1e19] text-white" : "border border-[#e2e7e0] bg-white text-[#202520]"}`}>{message.role === "user" ? message.text : <LinkifiedText text={message.text} />}</div></div>)}
          {busy && <p className="text-sm text-[#687069]">Looking into that...</p>}
          {error && <p role="alert" className="text-sm text-[#9b2424]">{error}</p>}
        </div>
      </div>
      <form onSubmit={(event) => void submit(event)} className="flex items-center gap-3 border-t border-[#e2e7e0] py-4">
        <label className="min-w-0 flex-1"><span className="sr-only">Ask the HR agent</span><textarea ref={input} rows={1} maxLength={4000} value={query} onChange={(event) => setQuery(event.target.value)} onKeyDown={(event) => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); event.currentTarget.form?.requestSubmit(); } }} placeholder="Ask a question..." className="block max-h-40 min-h-11 w-full resize-none rounded-md border border-[#d6ddd2] bg-white px-4 py-[0.65rem] text-sm leading-6 outline-none focus:border-[#86bc25]" /></label>
        <button type="submit" disabled={busy || !query.trim()} aria-label="Send message" title="Send message" className="flex size-11 shrink-0 items-center justify-center rounded-md bg-[#86bc25] text-black hover:bg-[#74a620] disabled:opacity-40"><ArrowUp size={19} /></button>
      </form>
    </div>
  );
}