import React, { useState } from 'react'
import { Badge, Button, Card, RiskMeter, Modal } from '../components/ui'
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'

const decisions = [
  { id: 'ESC-441', message: "This is fraud! Someone stole my identity using my Apple account!", intent: 'Account Access', risk: 'critical' as const, confidence: 62, decision: 'escalate', reasons: ['Account Security', 'Legal Concern'] },
  { id: 'ESC-440', message: "My order was delayed but they keep giving me excuses.", intent: 'Delivery Delay', risk: 'low' as const, confidence: 91, decision: 'auto', reasons: [] },
  { id: 'ESC-439', message: "I want a refund for a $2,400 MacBook Pro that stopped working.", intent: 'Refund Issue', risk: 'high' as const, confidence: 78, decision: 'escalate', reasons: ['High Value', 'Policy Restriction'] },
  { id: 'ESC-438', message: "I can't access my account after your update wiped everything.", intent: 'Account Access', risk: 'medium' as const, confidence: 85, decision: 'auto', reasons: [] },
]

const escalationTrend = [
  { day: 'Mon', rate: 12 }, { day: 'Tue', rate: 9 }, { day: 'Wed', rate: 14 },
  { day: 'Thu', rate: 11 }, { day: 'Fri', rate: 8 }, { day: 'Sat', rate: 6 }, { day: 'Sun', rate: 5 },
]

const escalationByReason = [
  { reason: 'Account Security', count: 84 },
  { reason: 'Legal Concern', count: 63 },
  { reason: 'High Value', count: 52 },
  { reason: 'Policy Restriction', count: 41 },
  { reason: 'Low Confidence', count: 38 },
]

const reasonBadgeVariant: Record<string, 'danger' | 'warning' | 'info' | 'purple'> = {
  'Account Security': 'danger',
  'Legal Concern': 'danger',
  'High Value': 'warning',
  'Policy Restriction': 'info',
  'Low Confidence': 'purple',
  'Sensitive Issue': 'warning',
}

export default function EscalationCenter() {
  const [selected, setSelected] = useState(decisions[0])
  const [confirmModal, setConfirmModal] = useState(false)
  const [pendingDecision, setPendingDecision] = useState<'auto' | 'escalate' | null>(null)

  function handleDecision(d: 'auto' | 'escalate') {
    setPendingDecision(d)
    setConfirmModal(true)
  }

  return (
    <div className="px-6 py-12 lg:px-12 lg:py-16 space-y-12 max-w-7xl mx-auto">
      <div className="editorial-section bg-figma-cream flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="editorial-eyebrow mb-3">Safety routing</div>
          <h1 className="editorial-page-title text-black">Escalation Decision Center</h1>
          <p className="text-lg font-light text-black mt-3">Review auto-handle vs human escalation decisions</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-center">
            <div className="text-lg font-semibold text-black">94.7%</div>
            <div className="text-sm text-black">Accuracy</div>
          </div>
          <div className="w-px h-8 bg-figma-soft" />
          <div className="text-center">
            <div className="text-lg font-semibold text-black">3.1%</div>
            <div className="text-sm text-black">False Escalation</div>
          </div>
          <div className="w-px h-8 bg-figma-soft" />
          <div className="text-center">
            <div className="text-lg font-semibold text-black">2.2%</div>
            <div className="text-sm text-black">Missed</div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Decision list */}
        <div className="space-y-3">
          {decisions.map(d => (
            <button key={d.id} onClick={() => setSelected(d)}
              className={`w-full text-left p-4 rounded-lg border cursor-pointer transition-all ${selected.id === d.id ? 'border-black bg-figma-lilac' : 'border-figma-hairline bg-white hover:border-figma-hairline'}`}>
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-mono text-black">{d.id}</span>
                <Badge variant={d.decision === 'escalate' ? 'warning' : 'success'}>
                  {d.decision === 'escalate' ? 'Escalate' : 'Auto Handle'}
                </Badge>
              </div>
              <p className="text-sm text-black mb-2 line-clamp-2">{d.message}</p>
              <div className="flex items-center justify-between">
                <Badge variant="outline" size="sm">{d.intent}</Badge>
                <Badge variant={d.risk === 'critical' ? 'danger' : d.risk === 'high' ? 'warning' : d.risk === 'medium' ? 'info' : 'success'} size="sm">
                  {d.risk}
                </Badge>
              </div>
            </button>
          ))}
        </div>

        {/* Decision detail */}
        <div className="lg:col-span-2 space-y-4">
          <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-semibold text-black font-mono">{selected.id}</span>
              <Badge variant={selected.decision === 'escalate' ? 'warning' : 'success'} size="md">
                Decision: {selected.decision === 'escalate' ? 'Escalate to Human' : 'Auto Handle'}
              </Badge>
            </div>

            <div className="bg-figma-soft rounded-lg p-4 mb-4">
              <div className="text-sm text-black mb-1.5">Customer Message</div>
              <p className="text-sm text-black leading-relaxed">{selected.message}</p>
            </div>

            <div className="grid grid-cols-3 gap-4 mb-5">
              <div>
                <div className="text-sm text-black mb-1">Detected Intent</div>
                <Badge variant="purple">{selected.intent}</Badge>
              </div>
              <div>
                <div className="text-sm text-black mb-1">Confidence</div>
                <div className="text-sm font-semibold text-black">{selected.confidence}%</div>
              </div>
              <div>
                <div className="text-sm text-black mb-1">Risk Level</div>
                <Badge variant={selected.risk === 'critical' ? 'danger' : selected.risk === 'high' ? 'warning' : selected.risk === 'medium' ? 'info' : 'success'}>
                  {selected.risk}
                </Badge>
              </div>
            </div>

            <div className="mb-5">
              <div className="text-sm text-black mb-2">Visual Risk Meter</div>
              <RiskMeter level={selected.risk} />
            </div>

            {selected.reasons.length > 0 && (
              <div className="mb-5">
                <div className="text-sm text-black mb-2">Escalation Reasons</div>
                <div className="flex flex-wrap gap-2">
                  {selected.reasons.map(r => (
                    <Badge key={r} variant={reasonBadgeVariant[r] || 'warning'}>{r}</Badge>
                  ))}
                </div>
              </div>
            )}

            <div className="flex gap-3 pt-4 border-t border-figma-hairline-soft">
              <Button variant="secondary" size="md" className="flex-1" onClick={() => handleDecision('auto')}>
                Mark as Auto-Handle
              </Button>
              <Button variant="primary" size="md" className="flex-1" onClick={() => handleDecision('escalate')}>
                Confirm Escalation
              </Button>
            </div>
          </Card>

          {/* Analytics */}
          <div className="grid grid-cols-2 gap-4">
            <Card className="p-6">
              <div className="text-xl font-bold text-black mb-4">Escalation Rate Trend</div>
              <ResponsiveContainer width="100%" height={140}>
                <LineChart data={escalationTrend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#F1F1F1" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#000000' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#000000' }} axisLine={false} tickLine={false} unit="%" />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #E6E6E6' }} />
                  <Line type="monotone" dataKey="rate" stroke="#F3C9B6" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </Card>

            <Card className="p-6">
              <div className="text-xl font-bold text-black mb-4">By Reason</div>
              <ResponsiveContainer width="100%" height={140}>
                <BarChart data={escalationByReason} layout="vertical" barSize={10}>
                  <XAxis type="number" tick={{ fontSize: 12, fill: '#000000' }} axisLine={false} tickLine={false} />
                  <YAxis dataKey="reason" type="category" tick={{ fontSize: 12, fill: '#000000' }} axisLine={false} tickLine={false} width={80} />
                  <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #E6E6E6' }} />
                  <Bar dataKey="count" fill="#000000" radius={[0,4,4,0]} />
                </BarChart>
              </ResponsiveContainer>
            </Card>
          </div>
        </div>
      </div>

      <Modal open={confirmModal} onClose={() => setConfirmModal(false)} title="Confirm Decision">
        <div className="space-y-4">
          <div className="bg-figma-soft rounded-lg p-4">
            <div className="text-sm text-black mb-1">Decision</div>
            <Badge variant={pendingDecision === 'escalate' ? 'warning' : 'success'}>
              {pendingDecision === 'escalate' ? 'Escalate to Human Review' : 'Auto Handle'}
            </Badge>
          </div>
          <p className="text-sm text-black">Are you sure you want to override the AI decision for <span className="font-mono font-medium">{selected.id}</span>?</p>
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={() => setConfirmModal(false)}>Cancel</Button>
            <Button variant="primary" className="flex-1" onClick={() => setConfirmModal(false)}>Confirm</Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
