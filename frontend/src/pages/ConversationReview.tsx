import React, { useState } from 'react'
import { Badge, Button } from '../components/ui'

const conversations = [
  { id: 'CVR-8821', customer: '@upset_user_2024', message: "My order hasn't arrived in 3 weeks! This is completely unacceptable. I need a refund immediately.", intent: 'Delivery Delay', confidence: 94, escalated: false, timestamp: '2024-01-15 14:32', status: 'resolved' },
  { id: 'CVR-8820', customer: '@john_smith_tech', message: "I received the completely wrong product. I ordered an iPhone 15 Pro but got an iPad mini.", intent: 'Wrong Item', confidence: 88, escalated: true, timestamp: '2024-01-15 14:15', status: 'escalated' },
  { id: 'CVR-8819', customer: '@sarah_j_mobile', message: "I can't log into my Apple account. I've tried resetting my password 5 times.", intent: 'Account Access', confidence: 96, escalated: false, timestamp: '2024-01-15 14:08', status: 'resolved' },
  { id: 'CVR-8818', customer: '@frustrated_buyer', message: "My payment keeps getting declined even though my card is valid!", intent: 'Payment Failure', confidence: 72, escalated: false, timestamp: '2024-01-15 13:54', status: 'review' },
  { id: 'CVR-8817', customer: '@techsupport_help', message: "I want to cancel my Apple One subscription and get a refund for this month.", intent: 'Subscription Issue', confidence: 91, escalated: false, timestamp: '2024-01-15 13:41', status: 'resolved' },
  { id: 'CVR-8816', customer: '@angry_customer99', message: "This is fraud! You charged my card twice for the same order!", intent: 'Payment Failure', confidence: 85, escalated: true, timestamp: '2024-01-15 13:22', status: 'escalated' },
]

const selectedThread = {
  id: 'CVR-8820',
  customer: '@john_smith_tech',
  messages: [
    { role: 'customer', text: "I received the completely wrong product. I ordered an iPhone 15 Pro but got an iPad mini. This is a huge mistake.", time: '2:15 PM' },
    { role: 'brand', text: "We're very sorry for this shipping error, John. We'll arrange an immediate return and priority shipment of your iPhone 15 Pro.", time: '2:18 PM', isAI: true },
    { role: 'customer', text: "How long will the replacement take? I need the phone for work starting Monday.", time: '2:20 PM' },
    { role: 'brand', text: "We can have the replacement to you by Friday with express shipping. You'll receive a tracking number within 2 hours.", time: '2:22 PM', isAI: true },
  ],
  aiAnalysis: {
    intent: 'Wrong Item',
    confidence: 88,
    escalation: true,
    escalationReason: 'High-value order + urgent timeline',
    risk: 'medium' as const,
    similarCases: [
      { id: 'CVR-7234', similarity: '94%', outcome: 'Resolved — replacement shipped' },
      { id: 'CVR-6891', similarity: '91%', outcome: 'Resolved — refund issued' },
    ],
    generatedReply: "We sincerely apologize for shipping the wrong item. We'll arrange an immediate return label for the iPad mini and expedite your iPhone 15 Pro. Express delivery will arrive by Friday. Your case has been escalated to our priority team.",
    humanReply: "So sorry about this mix-up, John! We're shipping your iPhone 15 Pro right away with express delivery — you'll have it by Friday. A prepaid return label for the iPad mini is on its way to your email.",
  }
}

export default function ConversationReview() {
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState(conversations[1].id)
  const [filter, setFilter] = useState('all')
  const [records, setRecords] = useState(conversations)
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [responses, setResponses] = useState<Record<string, { role: string; text: string; time: string; isAI?: boolean }[]>>({})
  const [notice, setNotice] = useState('')
  const [suggestionsOpen, setSuggestionsOpen] = useState(false)
  const query = search.trim().toLowerCase()
  const filtered = records.filter(record =>
    (filter === 'all' || record.status === filter) &&
    [record.id, record.customer, record.intent, record.message].some(value => value.toLowerCase().includes(query))
  )
  const current = records.find(record => record.id === selected)!
  const isDetailed = selected === selectedThread.id
  const draft = drafts[selected] ?? ''
  const messages: { role: string; text: string; time: string; isAI?: boolean }[] = [
    ...(isDetailed ? selectedThread.messages : [{ role: 'customer', text: current.message, time: current.timestamp.slice(11) }]),
    ...(responses[selected] ?? []),
  ]

  function updateDraft(text: string) {
    setDrafts(previous => ({ ...previous, [selected]: text }))
  }

  function selectConversation(id: string) {
    setSelected(id)
    setNotice('')
    setSuggestionsOpen(false)
  }

  function reviewConversation(status: string, outcome: string) {
    setRecords(previous => previous.map(record => record.id === selected ? { ...record, status, escalated: status === 'escalated' } : record))
    setNotice(`${selected} ${outcome}.`)
  }

  function sendResponse(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft.trim()) return
    const message = { role: 'brand', text: draft.trim(), time: new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) }
    setResponses(previous => ({ ...previous, [selected]: [...(previous[selected] ?? []), message] }))
    updateDraft('')
    setNotice('Response added to this review session.')
  }

  return (
    <div className="conversation-review-rows">
      <div className="cr-heading">
        <p>Quality operations</p>
        <h1>Conversation Review</h1>
      </div>
      {notice && <div className="cr-notice" role="status">{notice}</div>}
      <div className="cr-sections">
      {/* Left panel */}
      <section aria-label="Conversations" className="cr-list-section">
        <div className="cr-list-toolbar">
          <h2>Conversations</h2>
          <div className="relative">
            <label htmlFor="cr-search" className="sr-only">Search conversations</label>
            <input id="cr-search" type="text" placeholder="Search conversations..." value={search} onChange={event => setSearch(event.target.value)} />
          </div>
          <label className="cr-filter" htmlFor="cr-status">Status<select id="cr-status" value={filter} onChange={event => setFilter(event.target.value)}><option value="all">All</option><option value="resolved">Resolved</option><option value="escalated">Escalated</option><option value="review">Needs review</option></select></label>
        </div>

        <div className="cr-conversation-list">
          {filtered.length === 0 && <p className="cr-empty">No matching conversations</p>}
          {filtered.map(c => (
            <button key={c.id} aria-label={`${c.id}: ${c.intent}`} aria-pressed={selected === c.id} onClick={() => selectConversation(c.id)} className="cr-conversation-row w-full text-left cursor-pointer">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-mono text-black">{c.id}</span>
                <Badge variant={c.status === 'resolved' ? 'success' : c.status === 'escalated' ? 'warning' : 'danger'} size="sm">
                  {c.status}
                </Badge>
              </div>
              <div className="text-sm text-black line-clamp-2 mb-1.5">{c.message}</div>
              <div className="flex items-center justify-between">
                <Badge variant="outline" size="sm">{c.intent}</Badge>
                <span className="text-xs text-black">{c.confidence}%</span>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Center panel */}
      <section aria-label="Selected conversation" className="cr-thread-section">
        <div className="cr-thread-header">
          <div>
            <div className="text-sm font-semibold text-black font-mono">{current.id}</div>
            <div className="text-sm text-black">{current.customer} · <span>{messages.length} {messages.length === 1 ? 'message' : 'messages'}</span> · {current.status === 'review' ? 'Needs review' : current.status}</div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => reviewConversation('review', 'flagged for review')}>Reject</Button>
            <Button variant="outline" size="sm" onClick={() => reviewConversation('escalated', 'escalated')}>Escalate</Button>
            <Button variant="primary" size="sm" onClick={() => reviewConversation('resolved', 'approved')}>Approve</Button>
          </div>
        </div>

        <div className="cr-transcript" role="region" aria-label="Conversation transcript">
          {messages.map((msg, i) => (
            <div key={i} className={`flex ${msg.role === 'customer' ? 'justify-start' : 'justify-end'}`}>
              <div className={`max-w-lg rounded-lg px-4 py-3 text-sm ${
                msg.role === 'customer'
                  ? 'bg-white border border-figma-hairline text-black'
                  : msg.isAI
                    ? 'bg-black text-white'
                    : 'bg-figma-navy text-white'
              }`}>
                {msg.isAI && (
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <div className="w-3 h-3 rounded-full bg-black flex items-center justify-center">
                      <svg className="w-2 h-2 text-white" viewBox="0 0 24 24" fill="currentColor"><path d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>
                    </div>
                    <span className="text-sm text-white font-medium">AI Generated</span>
                  </div>
                )}
                {msg.text}
                <div className={`text-sm mt-1.5 ${msg.role === 'customer' ? 'text-black' : 'text-white/60'}`}>{msg.time}</div>
              </div>
            </div>
          ))}
        </div>

        <form className="cr-composer" onSubmit={sendResponse}>
          <label htmlFor="cr-response">Response</label>
          <textarea id="cr-response" dir="ltr" rows={2} placeholder="Edit or add a response..." value={draft} onChange={event => updateDraft(event.target.value)} />
          <div className="cr-composer-actions"><button type="submit" disabled={!draft.trim()}>Send response</button></div>
        </form>
      </section>

      {/* Right panel */}
      <section aria-label="AI analysis" className="cr-analysis-section">
        <div>
          <h2>AI Analysis</h2>

          <div className="cr-analysis-grid">
            <div>
              <div className="text-sm text-black mb-1">Detected Intent</div>
              <div className="cr-fact-value">{current.intent}</div>
              <div className="flex items-center gap-2 mt-2">
                <div className="flex-1 h-1.5 bg-figma-soft rounded-full overflow-hidden">
                  <div className="h-full bg-black rounded-full" style={{ width: `${current.confidence}%` }} />
                </div>
                <span className="text-xs text-black">{current.confidence}%</span>
              </div>
            </div>

            <div>
              <div className="text-sm text-black mb-2">Risk Assessment</div>
              <div className="cr-fact-value">{isDetailed ? 'Medium risk' : 'Not assessed'}</div>
            </div>

            <div>
              <div className="text-sm text-black mb-2">Escalation Reason</div>
              <div className="cr-fact-value">
                {current.escalated ? isDetailed ? selectedThread.aiAnalysis.escalationReason : 'Specialist review required' : 'No escalation requested'}
              </div>
            </div>
          </div>
          {isDetailed && <div className="cr-supporting-details">
            <details><summary>Similar cases</summary><div className="cr-detail-grid">{selectedThread.aiAnalysis.similarCases.map(item => <div key={item.id}><strong>{item.id}<span>{item.similarity}</span></strong><p>{item.outcome}</p></div>)}</div></details>
            <details open={suggestionsOpen}><summary onClick={event => { event.preventDefault(); setSuggestionsOpen(!suggestionsOpen) }}>Suggested replies</summary><div className="cr-detail-grid">{[
              { label: 'AI draft', text: selectedThread.aiAnalysis.generatedReply },
              { label: 'Human edit', text: selectedThread.aiAnalysis.humanReply },
            ].map(item => <div key={item.label}><h3>{item.label}</h3><p>{item.text}</p><Button variant="outline" size="sm" onClick={() => updateDraft(item.text)}>Use {item.label === 'AI draft' ? 'AI draft' : 'human edit'}</Button></div>)}</div></details>
          </div>}
        </div>

      </section>
      </div>
    </div>
  )
}
