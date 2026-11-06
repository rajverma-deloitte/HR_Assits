import React, { useEffect, useRef, useState } from 'react'
import { Badge, Button, Input, Modal, Select, Tabs } from '../components/ui'
import { EscalationCase, formatWaitTime, LIVE_CASE_ID, useEscalation } from '../lib/escalation'
import { categoryMeta, EscalationCategory } from '../lib/escalationRules'

function uid() { return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}` }
function nowStr() {
  return new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

const AGENT_NAME = 'Jordan Lee'

const icons = {
  headset: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 10a6 6 0 00-12 0v5a2 2 0 002 2h1v-6H6m12 0h-3v6h1a2 2 0 002-2v-5zm0 7a4 4 0 01-4 4h-2" /></svg>,
  clock: <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 2m6-2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>,
  shield: <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.62-4.02A11.96 11.96 0 0112 2.94a11.96 11.96 0 01-8.62 3.04A12.02 12.02 0 003 9c0 5.59 3.82 10.29 9 11.62 5.18-1.33 9-6.03 9-11.62 0-1.04-.13-2.05-.38-3.02z" /></svg>,
  sparkle: <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.29 6.86L21 12l-5.71 2.14L13 21l-2.29-6.86L5 12l5.71-2.14L13 3z" /></svg>,
  send: <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" /></svg>,
  check: <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg>,
  note: <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.59a1 1 0 01.7.29l5.42 5.42a1 1 0 01.29.7V19a2 2 0 01-2 2z" /></svg>,
  robot: <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>,
  user: <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>,
}

const priorityVariant = { urgent: 'danger', high: 'warning', medium: 'info' } as const

function statusLabel(status: EscalationCase['status']) {
  switch (status) {
    case 'pending_human': return 'waiting'
    case 'human_active': return 'active'
    case 'resolved': return 'resolved'
    default: return 'ai'
  }
}

function WaitTimer({ waitSince }: { waitSince: number | null }) {
  const [, setTick] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setTick(n => n + 1), 1000)
    return () => clearInterval(t)
  }, [])
  return <span className="font-mono text-black">{formatWaitTime(waitSince)}</span>
}

function CaseQueueItem({ item, active, onSelect, onTake }: { item: EscalationCase; active: boolean; onSelect: () => void; onTake: () => void }) {
  const isLive = item.id === LIVE_CASE_ID
  const isPending = item.status === 'pending_human'
  return (
    <div className="agent-queue-row" data-active={active}>
      <button className="agent-queue-select" aria-label={`${item.customerName}: ${item.subject}`} aria-pressed={active} onClick={onSelect}>
        <span className="agent-queue-customer"><span className="agent-avatar">{item.customerInitials}</span><strong>{item.customerName}</strong></span>
        <span className="agent-queue-subject" title={item.subject}><span>{item.id}</span>{item.subject}</span>
        <span className="agent-queue-badges">
          <Badge variant={priorityVariant[item.priority]} size="sm">{item.priority}</Badge>
          <Badge variant={isPending ? 'warning' : item.status === 'human_active' ? 'success' : 'outline'} size="sm">{statusLabel(item.status)}</Badge>
          {isLive && <Badge variant="info" size="sm">Live</Badge>}
        </span>
      </button>
      <div className="agent-queue-wait">{icons.clock}<WaitTimer waitSince={item.waitSince} /></div>
      <div className="agent-queue-action">
        {isPending && <button onClick={onTake} className="agent-take-button">Take</button>}
      </div>
    </div>
  )
}

function ConversationMessage({ message, customerInitials }: { message: EscalationCase['messages'][number]; customerInitials: string }) {
  if (message.sender === 'system') {
    return (
      <div className="flex items-center gap-3 py-1">
        <div className="flex-1 h-px bg-figma-soft" />
        <div className="text-sm text-black text-center px-2">{message.text}</div>
        <div className="flex-1 h-px bg-figma-soft" />
      </div>
    )
  }

  const isCustomer = message.sender === 'customer'
  const isAgent = message.sender === 'agent'

  return (
    <div className={`flex gap-2.5 ${isCustomer ? 'justify-start' : 'justify-end'}`}>
      {isCustomer && (
        <div className="w-7 h-7 rounded-lg bg-figma-lilac text-black flex items-center justify-center text-sm font-semibold shrink-0">{customerInitials}</div>
      )}
      <div className={`agent-message-content ${isCustomer ? '' : 'text-right'}`}>
        {isAgent && <div className="text-sm text-black mb-1 mr-1">You (Jordan Lee)</div>}
        <div className={`agent-message-bubble inline-block text-left ${
          isCustomer
            ? 'bg-figma-soft text-black rounded-tl-sm'
            : isAgent
            ? 'bg-black text-white rounded-tr-sm'
            : 'bg-figma-mint text-black border border-figma-hairline'
        }`}>
          {message.text}
        </div>
        <div className="agent-message-time">{message.sender === 'ai' ? 'AI · ' : ''}{message.time}</div>
      </div>
      {!isCustomer && (
        <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-sm font-semibold ${isAgent ? 'bg-black text-white' : 'bg-figma-lilac text-black'}`}>
          {isAgent ? 'JL' : icons.sparkle}
        </div>
      )}
    </div>
  )
}

export default function AgentWorkspace() {
  const { cases, dispatch } = useEscalation()
  const messagesEndRef = useRef<HTMLDivElement>(null)

  // Queue: cases that need human attention (not ai_handling, not fully resolved — unless we want to show those)
  const queueCases = cases
    .filter(c => c.status !== 'ai_handling' && c.status !== 'resolved')
    .sort((first, second) => Number(second.id === LIVE_CASE_ID) - Number(first.id === LIVE_CASE_ID))
  const resolvedCases = cases.filter(c => c.status === 'resolved')
  const allVisible = [...queueCases, ...resolvedCases]

  const [selectedId, setSelectedId] = useState<string>(queueCases[0]?.id ?? '')
  const [queueFilter, setQueueFilter] = useState('queue')
  const [caseSearch, setCaseSearch] = useState('')
  const [contextTab, setContextTab] = useState('customer')
  const [draft, setDraft] = useState('')
  const [internalNote, setInternalNote] = useState('')
  const [resolution, setResolution] = useState('replacement')
  const [resolveOpen, setResolveOpen] = useState(false)
  const [reassignOpen, setReassignOpen] = useState(false)
  const [notice, setNotice] = useState('')

  // Auto-select first queue item when cases arrive
  useEffect(() => {
    if (!selectedId && queueCases.length > 0) setSelectedId(queueCases[0].id)
  }, [queueCases, selectedId])

  // Auto-select live case when it escalates
  useEffect(() => {
    const live = cases.find(c => c.id === LIVE_CASE_ID)
    if (live && live.status === 'pending_human' && !selectedId) {
      setSelectedId(LIVE_CASE_ID)
    }
  }, [cases, selectedId])

  // Scroll to latest message when conversation changes
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [selectedId, cases])

  const searchQuery = caseSearch.trim().toLowerCase()
  const displayList = (queueFilter === 'queue' ? queueCases : allVisible)
    .filter(item => [item.customerName, item.subject, item.id].some(value => value.toLowerCase().includes(searchQuery)))
  const selected = allVisible.find(c => c.id === selectedId) ?? queueCases[0]

  function takeCase(item = selected) {
    if (!item) return
    setSelectedId(item.id)
    dispatch({ type: 'TAKE_CASE', caseId: item.id, agentName: AGENT_NAME })
    setDraft(`Hi ${item.customerName.split(' ')[0]}, I'm Jordan, a human support specialist. I've reviewed your full conversation and I'll take ownership of this from here. Let me look into this for you now.`)
    setNotice(`You've taken case ${item.id}. The customer has been notified.`)
  }

  function releaseToAI() {
    if (!selected) return
    dispatch({ type: 'RELEASE_TO_AI', caseId: selected.id })
    setNotice(`${selected.id} returned to AI assistant.`)
  }

  function sendReply() {
    if (!draft.trim() || !selected) return
    dispatch({
      type: 'ADD_MESSAGE',
      caseId: selected.id,
      message: { id: uid(), sender: 'agent', text: draft.trim(), time: nowStr() },
    })
    setDraft('')
    setNotice('Reply sent to the customer.')
  }

  function resolveCase() {
    if (!selected) return
    dispatch({ type: 'RESOLVE_CASE', caseId: selected.id })
    setResolveOpen(false)
    setNotice(`${selected.id} resolved and added to the quality-review stream.`)
  }

  function reassignCase() {
    setReassignOpen(false)
    setNotice(`${selected?.id} reassigned to the Account Security team.`)
  }

  const pendingCount = cases.filter(c => c.status === 'pending_human').length
  const activeCount = cases.filter(c => c.status === 'human_active').length

  return (
    <div className="agent-workspace min-h-full bg-white">
      {/* Header */}
      <header className="agent-workspace-header">
        <div className="agent-workspace-brand">
          <div className="agent-workspace-icon">{icons.headset}</div>
          <div>
            <div className="agent-workspace-eyebrow">Human operations</div>
            <div className="agent-workspace-title">
              <h1>Agent Workspace</h1>
              <span className="agent-workspace-tag">Human Support only</span>
            </div>
          </div>
        </div>
        <div className="agent-workspace-toolbar">
          <div className="agent-workspace-counts" role="group" aria-label="Case queue summary">
            <span><strong>{pendingCount}</strong> waiting</span>
            <span><strong>{activeCount}</strong> active</span>
          </div>
          <div className="agent-workspace-controls">
            <span className="agent-workspace-availability"><span aria-hidden="true" />Available</span>
            {pendingCount > 0 && (
              <Button variant="primary" size="sm" onClick={() => {
                const next = queueCases.find(c => c.status === 'pending_human')
                if (next) takeCase(next)
              }}>
                Claim next case
              </Button>
            )}
          </div>
        </div>
      </header>

      {notice && (
        <div className="agent-notice" role="status">
          <div className="text-black">{icons.check}</div>
          <div className="flex-1">{notice}</div>
          <Button variant="ghost" size="sm" onClick={() => setNotice('')}>Dismiss</Button>
        </div>
      )}

      <div className="agent-workspace-rows">
        {/* Queue sidebar */}
        <section className="agent-queue-section" aria-label="Escalation queue">
          <div className="agent-queue-toolbar">
            <h2>Escalation queue</h2>
            <Input
              placeholder="Search cases"
              value={caseSearch}
              onChange={setCaseSearch}
              className="agent-case-search"
              icon={<svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>}
            />
            <div className="agent-queue-tabs">
              <Tabs
                active={queueFilter}
                onChange={setQueueFilter}
                tabs={[
                  { id: 'queue', label: `Queue ${queueCases.length}` },
                  { id: 'all', label: `All ${allVisible.length}` },
                ]}
              />
            </div>
          </div>

          {displayList.length === 0 ? (
            <div className="agent-empty">{searchQuery ? 'No matching cases' : 'Queue is clear'}</div>
          ) : (
            <div className="agent-queue-list">
              {displayList.map(item => (
                <CaseQueueItem
                  key={item.id}
                  item={item}
                  active={item.id === selected?.id}
                  onSelect={() => setSelectedId(item.id)}
                  onTake={() => takeCase(item)}
                />
              ))}
            </div>
          )}
        </section>

        {/* Main conversation */}
        <section className="agent-conversation-section" aria-label="Case conversation">
          {!selected ? (
            <div className="agent-empty">
              <div className="mx-auto mb-3 flex size-11 items-center justify-center rounded-full bg-figma-soft text-black">{icons.headset}</div>
              <div className="text-sm font-medium text-black">Select a case to get started</div>
            </div>
          ) : (
            <div>
              {/* Case header */}
              <div className="agent-case-header">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-full bg-figma-lilac text-black flex items-center justify-center text-sm font-semibold shrink-0">{selected.customerInitials}</div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="text-sm font-semibold text-black">{selected.customerName}</div>
                      <Badge variant={priorityVariant[selected.priority]}>{selected.priority}</Badge>
                      <Badge variant={selected.status === 'resolved' ? 'success' : selected.status === 'human_active' ? 'success' : selected.status === 'pending_human' ? 'warning' : 'info'}>
                        {statusLabel(selected.status)}
                      </Badge>
                      {selected.id === LIVE_CASE_ID && <Badge variant="purple">Live session</Badge>}
                    </div>
                    <div className="text-sm text-black mt-1 truncate">{selected.id} · {selected.subject}</div>
                  </div>
                </div>
                <div className="agent-case-controls">
                  {selected.status === 'pending_human' && (
                    <Button variant="primary" size="sm" icon={icons.user} onClick={() => takeCase()}>Take case</Button>
                  )}
                  {selected.status === 'human_active' && (
                    <>
                      <Button variant="outline" size="sm" icon={icons.robot} onClick={releaseToAI}>Return to AI</Button>
                      <Button variant="outline" size="sm" onClick={() => setReassignOpen(true)}>Reassign</Button>
                      <Button variant="primary" size="sm" icon={icons.check} onClick={() => setResolveOpen(true)}>Resolve</Button>
                    </>
                  )}
                  {selected.status === 'resolved' && (
                    <Badge variant="success">Resolved</Badge>
                  )}
                </div>
              </div>

              {/* Pending human — big CTA */}
              {selected.status === 'pending_human' && (
                <div className="agent-waiting-notice">
                  {icons.clock}<span>Waiting for an agent to take this case.</span>
                </div>
              )}

              {/* Messages */}
              <div className="agent-messages">
                <div className="flex justify-center">
                  <Badge variant="outline">Today · Conversation transferred from AI</Badge>
                </div>
                {selected.messages.map(message => (
                  <ConversationMessage key={message.id} message={message} customerInitials={selected.customerInitials} />
                ))}
                <div ref={messagesEndRef} />
              </div>

              {/* Reply composer — only when human_active */}
              {selected.status === 'human_active' && (
                <div className="agent-composer">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                    <div className="flex items-center gap-2">
                      <div className="text-sm font-semibold text-black">Reply to {selected.customerName.split(' ')[0]}</div>
                      <Badge variant="success" size="sm">Human reply</Badge>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      icon={icons.sparkle}
                      onClick={() => {
                        setDraft(`Hi ${selected.customerName.split(' ')[0]}, I've reviewed everything and I'm working on a resolution now. I'll update you within the next few minutes.`)
                      }}
                    >
                      Improve draft
                    </Button>
                  </div>
                  <textarea
                    aria-label="Reply to customer"
                    dir="ltr"
                    rows={3}
                    value={draft}
                    onChange={e => setDraft(e.currentTarget.value)}
                    className="block w-full min-h-20 resize-y rounded-md border border-figma-hairline bg-white px-3.5 py-3 text-left text-sm text-black leading-relaxed focus:outline-none focus:ring-2 focus:ring-black/20 focus:border-black"
                  />
                  <div className="flex flex-col sm:flex-row sm:items-center gap-3 mt-3">
                    <div className="flex items-center gap-2 text-sm text-black">
                      <div className="text-black">{icons.shield}</div>
                      Customer data verified · Reply will be logged
                    </div>
                    <div className="flex gap-2 sm:ml-auto">
                      <Button variant="outline" size="sm" icon={icons.note} onClick={() => setNotice('Internal note saved.')}>Add note</Button>
                      <Button variant="primary" size="sm" icon={icons.send} onClick={sendReply} disabled={!draft.trim()}>Send reply</Button>
                    </div>
                  </div>
                </div>
              )}

              {/* AI handling — no reply box, show info */}
              {selected.status === 'ai_handling' && (
                <div className="border-t border-figma-hairline px-5 py-4 bg-figma-lilac flex items-center gap-3">
                  <div className="w-7 h-7 rounded-lg bg-figma-lilac text-black flex items-center justify-center shrink-0">{icons.sparkle}</div>
                  <div className="text-sm text-black">AI is currently handling this conversation. You can take over at any time.</div>
                  <Button variant="outline" size="sm" className="ml-auto shrink-0" onClick={() => takeCase()}>Take over</Button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Context panel */}
        {selected && (
          <section className="agent-context-section" aria-label="Case context">
            <div className="agent-context-body">
              <div className="agent-context-tabs" role="tablist" aria-label="Case details">
                {[
                  { id: 'customer', label: 'Customer' },
                  { id: 'ai', label: 'AI context' },
                ].map(tab => (
                  <button key={tab.id} id={`context-tab-${tab.id}`} role="tab" aria-selected={contextTab === tab.id} aria-controls="case-context-panel" onClick={() => setContextTab(tab.id)}>{tab.label}</button>
                ))}
              </div>

              {contextTab === 'customer' ? (
                <div id="case-context-panel" role="tabpanel" aria-labelledby="context-tab-customer" className="agent-customer-context">
                  <div className="agent-context-identity">
                    <span className="agent-avatar">{selected.customerInitials}</span>
                    <div>
                      <div className="text-sm font-semibold text-black">{selected.customerName}</div>
                      <div className="text-sm text-black">Customer since 2021 · Verified</div>
                    </div>
                  </div>
                  <dl className="agent-context-facts">
                    {[
                      ['Order', selected.order],
                      ['Value', selected.value],
                      ['Channel', selected.channel],
                      ['Turn count', String(selected.turnCount)],
                      ['Intent', selected.intent],
                      ['AI confidence', `${selected.aiConfidence}%`],
                      ['Sentiment', selected.sentiment],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd>{value}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="agent-context-note">
                    <span>Internal note</span>
                    <Input placeholder="Add a note visible only to agents" value={internalNote} onChange={setInternalNote} />
                  </div>
                </div>
              ) : (
                <div id="case-context-panel" role="tabpanel" aria-labelledby="context-tab-ai" className="agent-ai-context">
                  {/* Escalation category badge */}
                  {selected.escalationCategory && (() => {
                    const meta = categoryMeta[selected.escalationCategory as EscalationCategory]
                    const severityColor = selected.escalationSeverity === 'critical'
                      ? 'bg-black text-white'
                      : selected.escalationSeverity === 'high'
                      ? 'bg-black text-white'
                      : 'bg-black text-white'
                    return meta ? (
                      <div className={`rounded-lg border p-3 flex items-center gap-3 ${meta.color}`}>
                        <span className="text-lg shrink-0">{meta.icon}</span>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-semibold">{meta.label}</div>
                          <div className="text-sm opacity-80 mt-0.5 capitalize">{selected.escalationCategory.replace('_', ' ')}</div>
                        </div>
                        <span className={`text-xs font-bold uppercase px-2 py-0.5 rounded-full ${severityColor}`}>
                          {selected.escalationSeverity}
                        </span>
                      </div>
                    ) : null
                  })()}

                  {selected.escalationReason && (
                    <div className="rounded-lg bg-figma-cream border border-figma-hairline p-4">
                      <div className="text-sm font-semibold text-black">Why this was escalated</div>
                      <div className="text-sm text-black leading-relaxed mt-2">{selected.escalationReason}</div>
                    </div>
                  )}

                  {selected.aiSummary ? (
                    <div className="rounded-lg bg-figma-lilac border border-figma-hairline p-4">
                      <div className="flex items-center gap-2 text-sm font-semibold text-black">{icons.sparkle}AI handoff summary</div>
                      <div className="text-sm text-black/80 leading-relaxed mt-2">{selected.aiSummary}</div>
                    </div>
                  ) : (
                    <div className="rounded-lg bg-figma-soft border border-figma-hairline-soft p-4 text-sm text-black text-center">No AI summary available yet.</div>
                  )}

                  {selected.sources.length > 0 && (
                    <div>
                      <div className="text-sm font-semibold text-black mb-2">Grounding sources</div>
                      <div className="space-y-2">
                        {selected.sources.map(source => (
                          <div key={source} className="rounded-lg border border-figma-hairline px-3 py-2 text-sm text-black flex items-center gap-2">
                            <div className="text-black">{icons.check}</div>{source}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            <details className="agent-resolution">
              <summary>Resolution checklist</summary>
              <div className="agent-checklist">
                {[
                  { label: 'Identity or order verified', done: selected.turnCount > 0 },
                  { label: 'Customer concern understood', done: selected.turnCount > 1 },
                  { label: 'Policy and sources reviewed', done: selected.status === 'human_active' },
                  { label: 'Next step clearly communicated', done: selected.messages.some(m => m.sender === 'agent') },
                ].map(item => (
                  <div key={item.label} className="flex items-center gap-2 text-sm text-black">
                    <div className={`w-5 h-5 rounded-md flex items-center justify-center ${item.done ? 'bg-figma-mint text-black' : 'bg-figma-soft text-black'}`}>
                      {item.done && icons.check}
                    </div>
                    {item.label}
                  </div>
                ))}
              </div>
            </details>
          </section>
        )}
      </div>

      {/* Resolve modal */}
      {selected && (
        <>
          <Modal open={resolveOpen} onClose={() => setResolveOpen(false)} title={`Resolve ${selected.id}`}>
            <div className="space-y-4">
              <div className="rounded-lg bg-figma-mint border border-figma-hairline p-4 text-sm text-black">
                Confirm the outcome before closing this customer conversation.
              </div>
              <div>
                <div className="text-sm font-medium text-black mb-2">Resolution outcome</div>
                <Select
                  value={resolution}
                  onChange={setResolution}
                  className="w-full"
                  options={[
                    { value: 'replacement', label: 'Replacement or recovery initiated' },
                    { value: 'refund', label: 'Refund approved' },
                    { value: 'information', label: 'Information provided' },
                    { value: 'fixed', label: 'Issue fixed during conversation' },
                  ]}
                />
              </div>
              <div>
                <div className="text-sm font-medium text-black mb-2">Private resolution note</div>
                <Input placeholder="Summarize the action taken" value={internalNote} onChange={setInternalNote} />
              </div>
              <div className="flex gap-2">
                <Button variant="secondary" className="flex-1" onClick={() => setResolveOpen(false)}>Cancel</Button>
                <Button variant="primary" className="flex-1" icon={icons.check} onClick={resolveCase}>Resolve case</Button>
              </div>
            </div>
          </Modal>

          <Modal open={reassignOpen} onClose={() => setReassignOpen(false)} title="Reassign case">
            <div className="space-y-4">
              <div className="text-sm text-black">Move {selected.id} to a specialist team. The full conversation and AI context will be preserved.</div>
              <Select
                value="security"
                onChange={() => undefined}
                className="w-full"
                options={[
                  { value: 'security', label: 'Account Security' },
                  { value: 'payments', label: 'Payments & Billing' },
                  { value: 'orders', label: 'Orders & Delivery' },
                  { value: 'senior', label: 'Senior Support' },
                ]}
              />
              <div className="flex gap-2">
                <Button variant="secondary" className="flex-1" onClick={() => setReassignOpen(false)}>Cancel</Button>
                <Button variant="primary" className="flex-1" onClick={reassignCase}>Reassign</Button>
              </div>
            </div>
          </Modal>
        </>
      )}
    </div>
  )
}
