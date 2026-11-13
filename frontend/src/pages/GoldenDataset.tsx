import React, { useState } from 'react'
import { Badge, Button, Card, Input, Select, Modal, ProgressBar } from '../components/ui'

const initialRecords = [
  { id: 'GD-1021', conversation: "I haven't received my order in 3 weeks", intent: 'Delivery Delay', reply: "We apologize for the delay and are investigating...", escalation: 'No', reviewer: 'Sarah K.', date: '2024-01-14', status: 'approved' },
  { id: 'GD-1020', conversation: "My account was hacked, please help!", intent: 'Account Access', reply: "Please immediately change your password and enable 2FA...", escalation: 'Yes', reviewer: 'Marcus L.', date: '2024-01-14', status: 'approved' },
  { id: 'GD-1019', conversation: "I want a refund for broken AirPods", intent: 'Refund Issue', reply: "We're sorry to hear about the issue with your AirPods...", escalation: 'No', reviewer: 'Jamie L.', date: '2024-01-13', status: 'review' },
  { id: 'GD-1018', conversation: "Payment keeps failing for my purchase", intent: 'Payment Failure', reply: "Let's troubleshoot your payment issue step by step...", escalation: 'No', reviewer: 'Sarah K.', date: '2024-01-13', status: 'approved' },
  { id: 'GD-1017', conversation: "I received the wrong MacBook model", intent: 'Wrong Item', reply: "We sincerely apologize for the mix-up with your order...", escalation: 'Yes', reviewer: 'Alex W.', date: '2024-01-12', status: 'conflict' },
  { id: 'GD-1016', conversation: "How do I cancel Apple Music subscription?", intent: 'Subscription Issue', reply: "To cancel your Apple Music subscription, go to Settings...", escalation: 'No', reviewer: 'Marcus L.', date: '2024-01-12', status: 'approved' },
]

const storageKey = 'supportmind.goldenExamples'
const intents = ['Delivery Delay', 'Refund Issue', 'Account Access', 'Payment Failure', 'Wrong Item', 'Subscription Issue', 'Order Cancellation', 'Return Request', 'Product Support', 'Billing Issue', 'Warranty Claim', 'General Inquiry']
const intentOptions = intents.map(intent => ({ value: intent, label: intent }))

function loadRecords(): typeof initialRecords {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(storageKey) ?? 'null')
    if (Array.isArray(saved) && saved.every(record => record &&
      ['id', 'conversation', 'intent', 'reply', 'escalation', 'reviewer', 'date', 'status'].every(key => typeof record[key] === 'string'))) {
      return saved
    }
  } catch {}
  return initialRecords
}

export default function GoldenDataset() {
  const [records, setRecords] = useState(loadRecords)
  const [search, setSearch] = useState('')
  const [filterIntent, setFilterIntent] = useState('all')
  const [filterStatus, setFilterStatus] = useState('all')
  const [addModal, setAddModal] = useState(false)
  const [selected, setSelected] = useState<string[]>([])
  const [conversation, setConversation] = useState('')
  const [intent, setIntent] = useState(intents[0])
  const [escalation, setEscalation] = useState('No')
  const [reply, setReply] = useState('')
  const [error, setError] = useState('')

  function closeModal() {
    setAddModal(false)
    setConversation('')
    setIntent(intents[0])
    setEscalation('No')
    setReply('')
    setError('')
  }

  function saveExample() {
    if (!conversation.trim() || !reply.trim()) {
      setError('Enter a customer message and a gold reply.')
      return
    }
    const nextId = Math.max(0, ...records.map(record => Number(record.id.replace('GD-', '')) || 0)) + 1
    const nextRecords = [{
      id: `GD-${nextId}`, conversation: conversation.trim(), intent, reply: reply.trim(), escalation,
      reviewer: 'Unassigned', date: new Date().toISOString().slice(0, 10), status: 'review',
    }, ...records]
    try {
      localStorage.setItem(storageKey, JSON.stringify(nextRecords))
    } catch {
      setError('Unable to save the example. Check that browser storage is available and try again.')
      return
    }
    setRecords(nextRecords)
    setSearch('')
    setFilterIntent('all')
    setFilterStatus('all')
    setSelected([])
    closeModal()
  }

  const filtered = records.filter(r =>
    (filterIntent === 'all' || r.intent === filterIntent) &&
    (filterStatus === 'all' || r.status === filterStatus) &&
    r.conversation.toLowerCase().includes(search.toLowerCase())
  )

  function toggleSelect(id: string) {
    setSelected(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id])
  }

  return (
    <div className="px-6 py-12 lg:px-12 lg:py-16 space-y-12 max-w-7xl mx-auto">
      <div className="editorial-section bg-figma-lime flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="editorial-eyebrow mb-3">Ground truth</div>
          <h1 className="editorial-page-title text-black">Golden Dataset Manager</h1>
          <p className="text-lg font-light text-black mt-3">Manage manually labeled ground-truth examples</p>
        </div>
        <Button variant="primary" size="sm" onClick={() => setAddModal(true)}
          icon={<svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>}>
          Add Example
        </Button>
      </div>

      {/* Progress indicators */}
      <div className="grid grid-cols-3 gap-4">
        <Card className="border-0 bg-figma-lilac p-5">
          <div className="text-sm text-black mb-1">Total Labels</div>
          <div className="text-2xl font-semibold text-black">{(3421 + records.length - initialRecords.length).toLocaleString()}</div>
          <div className="text-sm text-black mt-1">+124 this week</div>
        </Card>
        <Card className="border-0 bg-figma-cream p-5">
          <div className="text-sm text-black mb-2">Review Completion</div>
          <div className="text-2xl font-semibold text-black mb-2">87.4%</div>
          <ProgressBar value={87.4} color="indigo" />
        </Card>
        <Card className="border-0 bg-figma-mint p-5">
          <div className="text-sm text-black mb-1">Inter-Annotator Agreement</div>
          <div className="text-2xl font-semibold text-black">92.1%</div>
          <Badge variant="success" size="sm">High</Badge>
        </Card>
      </div>

      {/* Filters */}
      <Card className="p-6">
        <div className="flex flex-wrap gap-3 items-center">
          <Input placeholder="Search conversations..." value={search} onChange={setSearch} className="w-64"
            icon={<svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>}
          />
          <Select value={filterIntent} onChange={setFilterIntent} options={[
            { value: 'all', label: 'All Intents' },
            ...intentOptions,
          ]} />
          <Select value={filterStatus} onChange={setFilterStatus} options={[
            { value: 'all', label: 'All Status' },
            { value: 'approved', label: 'Approved' },
            { value: 'review', label: 'In Review' },
            { value: 'conflict', label: 'Conflict' },
          ]} />

          {selected.length > 0 && (
            <div className="flex items-center gap-2 ml-auto">
              <span className="text-sm text-black">{selected.length} selected</span>
              <Button variant="secondary" size="sm">Approve Selected</Button>
              <Button variant="danger" size="sm">Delete</Button>
            </div>
          )}
        </div>
      </Card>

      {/* Table */}
      <Card>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-figma-hairline">
                <th className="px-4 py-3 w-10">
                  <input type="checkbox" className="accent-black" onChange={e => setSelected(e.target.checked ? records.map(r => r.id) : [])} />
                </th>
                {['ID', 'Conversation', 'Intent', 'Escalation', 'Reply Preview', 'Reviewer', 'Date', 'Status', 'Actions'].map(h => (
                  <th key={h} className="text-left text-xs font-medium text-black uppercase tracking-wide px-4 py-3">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-figma-hairline-soft">
              {filtered.map(r => (
                <tr key={r.id} className="hover:bg-figma-soft transition-colors">
                  <td className="px-4 py-3.5">
                    <input type="checkbox" className="accent-black" checked={selected.includes(r.id)} onChange={() => toggleSelect(r.id)} />
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-black">{r.id}</td>
                  <td className="px-4 py-3.5 max-w-xs">
                    <span className="text-black line-clamp-1">{r.conversation}</span>
                  </td>
                  <td className="px-4 py-3.5"><Badge variant="outline">{r.intent}</Badge></td>
                  <td className="px-4 py-3.5">
                    <Badge variant={r.escalation === 'Yes' ? 'warning' : 'success'} size="sm">{r.escalation}</Badge>
                  </td>
                  <td className="px-4 py-3.5 max-w-xs">
                    <span className="text-sm text-black line-clamp-1">{r.reply}</span>
                  </td>
                  <td className="px-4 py-3.5 text-sm text-black">{r.reviewer}</td>
                  <td className="px-4 py-3.5 text-xs font-mono text-black">{r.date}</td>
                  <td className="px-4 py-3.5">
                    <Badge variant={r.status === 'approved' ? 'success' : r.status === 'conflict' ? 'danger' : 'warning'}>
                      {r.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex gap-1">
                      <Button variant="ghost" size="sm">Edit</Button>
                      <Button variant="ghost" size="sm">View</Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between px-5 py-3 border-t border-figma-hairline-soft">
          <span className="text-sm text-black">Showing {filtered.length} of {records.length} records</span>
          <div className="flex gap-1">
            {[1, 2, 3].map(p => (
              <button key={p} className={`w-7 h-7 rounded-md text-sm font-medium cursor-pointer ${p === 1 ? 'bg-black text-white' : 'text-black hover:bg-figma-soft'}`}>{p}</button>
            ))}
          </div>
        </div>
      </Card>

      <Modal open={addModal} onClose={closeModal} title="Add Golden Example">
        <div className="space-y-4">
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <div>
            <label htmlFor="golden-message" className="text-sm font-medium text-black mb-1.5 block">Customer Message</label>
            <textarea id="golden-message" value={conversation} onChange={event => setConversation(event.target.value)} className="w-full bg-white border border-figma-hairline rounded-md px-3.5 py-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-black/20" rows={3} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-sm font-medium text-black block"><span className="mb-1.5 block">Intent</span>
                <Select value={intent} onChange={setIntent} options={intentOptions} className="w-full" />
              </label>
            </div>
            <div>
              <label className="text-sm font-medium text-black block"><span className="mb-1.5 block">Escalation</span>
                <Select value={escalation} onChange={setEscalation} options={[{ value: 'No', label: 'No' }, { value: 'Yes', label: 'Yes' }]} className="w-full" />
              </label>
            </div>
          </div>
          <div>
            <label htmlFor="golden-reply" className="text-sm font-medium text-black mb-1.5 block">Gold Reply</label>
            <textarea id="golden-reply" value={reply} onChange={event => setReply(event.target.value)} className="w-full bg-white border border-figma-hairline rounded-md px-3.5 py-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-black/20" rows={4} />
          </div>
          <div className="flex gap-2 pt-2">
            <Button variant="secondary" className="flex-1" onClick={closeModal}>Cancel</Button>
            <Button variant="primary" className="flex-1" onClick={saveExample}>Save Example</Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
