import React, { useState } from 'react'
import { Badge, Button, Card, Tabs } from '../components/ui'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts'

const failures = [
  { id: 'FL-2041', message: "The delivery guy was extremely rude to me", predicted: 'Delivery Delay', expected: 'Other', type: 'Wrong Intent', rootCause: 'Edge case — sentiment-driven message misclassified as logistical complaint', confidence: 61 },
  { id: 'FL-2040', message: "I bought 3 AirPods and none of them work", predicted: 'Wrong Item', expected: 'Refund Issue', type: 'Wrong Intent', rootCause: 'Multi-item complaint confused intent classifier', confidence: 74 },
  { id: 'FL-2039', message: "Your AI chatbot is terrible and unhelpful", predicted: 'Account Access', expected: 'Other', type: 'Wrong Intent', rootCause: 'No clear intent category for meta-complaints', confidence: 52 },
  { id: 'FL-2038', message: "I need to speak to a manager immediately", predicted: 'auto', expected: 'escalate', type: 'Missed Escalation', rootCause: 'Escalation keywords not detected in short messages', confidence: 68 },
  { id: 'FL-2037', message: "My account is showing fraudulent charges from Russia", predicted: 'Payment Failure', expected: 'Account Access', type: 'Wrong Intent', rootCause: 'Fraud signals not weighted heavily enough vs payment keywords', confidence: 76 },
]

const failureTypeData = [
  { type: 'Wrong Intent', count: 124, color: '#000000' },
  { type: 'Bad Reply', count: 87, color: '#F3C9B6' },
  { type: 'Missed Escalation', count: 63, color: '#FF3D8B' },
  { type: 'Low Confidence', count: 52, color: '#C5B0F4' },
  { type: 'Missing Context', count: 31, color: '#1F1D3D' },
]

const heatmapData = [
  { intent: 'Refund', refund: 0, delivery: 8, account: 4, payment: 12, wrong: 6 },
  { intent: 'Delivery', refund: 5, delivery: 0, account: 2, payment: 4, wrong: 8 },
  { intent: 'Account', refund: 2, delivery: 1, account: 0, payment: 8, wrong: 3 },
  { intent: 'Payment', refund: 14, delivery: 3, account: 6, payment: 0, wrong: 4 },
]

export default function FailureAnalysis() {
  const [tab, setTab] = useState('explorer')
  const [selected, setSelected] = useState(failures[0])

  return (
    <div className="px-6 py-12 lg:px-12 lg:py-16 space-y-12 max-w-7xl mx-auto">
      <div className="editorial-section bg-figma-pink flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="editorial-eyebrow mb-3">Quality improvement</div>
          <h1 className="editorial-page-title text-black">Failure Analysis Workspace</h1>
          <p className="text-lg font-light text-black mt-3">Understand and fix model failure patterns</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm">Export Failures</Button>
          <Button variant="primary" size="sm">Create Fix Task</Button>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-5 gap-3">
        {failureTypeData.map(f => (
          <Card key={f.type} className="p-4 text-center">
            <div className="text-xl font-semibold mb-1" style={{ color: f.color }}>{f.count}</div>
            <div className="text-sm text-black">{f.type}</div>
          </Card>
        ))}
      </div>

      <Tabs
        tabs={[
          { id: 'explorer', label: 'Failure Explorer' },
          { id: 'analytics', label: 'Visual Analytics' },
          { id: 'heatmap', label: 'Intent Heatmap' },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'explorer' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Failure list */}
          <div className="space-y-3">
            {failures.map(f => (
              <button key={f.id} onClick={() => setSelected(f)}
                className={`w-full text-left p-4 rounded-lg border cursor-pointer transition-all ${selected.id === f.id ? 'border-black bg-figma-pink' : 'border-figma-hairline bg-white hover:border-figma-hairline'}`}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-mono text-black">{f.id}</span>
                  <Badge variant={f.type === 'Missed Escalation' ? 'danger' : 'warning'} size="sm">{f.type}</Badge>
                </div>
                <p className="text-sm text-black mb-2 line-clamp-2">"{f.message}"</p>
                <div className="flex gap-2">
                  <div className="flex items-center gap-1">
                    <span className="text-sm text-black">Got:</span>
                    <Badge variant="danger" size="sm">{f.predicted}</Badge>
                  </div>
                  <div className="flex items-center gap-1">
                    <span className="text-sm text-black">Expected:</span>
                    <Badge variant="success" size="sm">{f.expected}</Badge>
                  </div>
                </div>
              </button>
            ))}
          </div>

          {/* Detail */}
          <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-semibold text-black font-mono">{selected.id}</span>
              <Badge variant="danger">{selected.type}</Badge>
            </div>

            <div className="space-y-4">
              <div className="bg-figma-soft rounded-lg p-3">
                <div className="text-sm text-black mb-1">Original Message</div>
                <p className="text-sm text-black">"{selected.message}"</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="bg-figma-pink rounded-lg p-3">
                  <div className="text-xs text-black mb-1 uppercase font-medium">Predicted</div>
                  <Badge variant="danger">{selected.predicted}</Badge>
                  <div className="text-xs text-black mt-1">{selected.confidence}% conf</div>
                </div>
                <div className="bg-figma-mint rounded-lg p-3">
                  <div className="text-xs text-black mb-1 uppercase font-medium">Expected</div>
                  <Badge variant="success">{selected.expected}</Badge>
                </div>
              </div>

              <div className="bg-figma-cream rounded-lg p-3 border border-figma-hairline">
                <div className="text-sm font-medium text-black mb-1.5">Root Cause Analysis</div>
                <p className="text-sm text-black">{selected.rootCause}</p>
              </div>

              <div>
                <label className="text-sm font-medium text-black mb-1.5 block">Additional Notes</label>
                <textarea className="w-full bg-white border border-figma-hairline rounded-md px-3.5 py-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-black/20" rows={3} placeholder="Add root cause notes..." />
              </div>

              <div className="flex gap-2">
                <Button variant="outline" size="sm" className="flex-1">Assign Owner</Button>
                <Button variant="primary" size="sm" className="flex-1">Create Fix Task</Button>
              </div>
            </div>
          </Card>
        </div>
      )}

      {tab === 'analytics' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card className="p-6">
            <div className="text-xl font-bold text-black mb-4">Top Failure Types</div>
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={failureTypeData} barSize={32}>
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F1F1" vertical={false} />
                <XAxis dataKey="type" tick={{ fontSize: 12, fill: '#000000' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#000000' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #E6E6E6' }} />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {failureTypeData.map((d, i) => <Cell key={i} fill={d.color} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </Card>
          <Card className="p-6">
            <div className="text-xl font-bold text-black mb-4">Failure Breakdown</div>
            <div className="space-y-3">
              {failureTypeData.map(f => (
                <div key={f.type} className="flex items-center gap-3">
                  <div className="w-24 text-sm text-black shrink-0">{f.type}</div>
                  <div className="flex-1 h-2 bg-figma-soft rounded-full overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${(f.count / 124) * 100}%`, background: f.color }} />
                  </div>
                  <span className="w-8 text-right text-xs text-black">{f.count}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === 'heatmap' && (
        <Card className="p-6">
          <div className="text-sm font-semibold text-black mb-1">Intent Failure Heatmap</div>
          <div className="text-sm text-black mb-5">Number of times each intent was confused with another</div>
          <div className="overflow-x-auto">
            <table className="text-sm text-center">
              <thead>
                <tr>
                  <th className="w-24 text-left text-black font-medium pb-3 pr-4">Predicted →</th>
                  {['Refund', 'Delivery', 'Account', 'Payment', 'Wrong Item'].map(h => (
                    <th key={h} className="w-20 text-black font-medium pb-3 px-2">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {heatmapData.map(row => (
                  <tr key={row.intent}>
                    <td className="text-left text-black font-medium py-2 pr-4">{row.intent}</td>
                    {[row.refund, row.delivery, row.account, row.payment, row.wrong].map((v, ci) => (
                      <td key={ci} className="py-2 px-2">
                        <div className={`w-14 h-10 mx-auto rounded-lg flex items-center justify-center font-mono font-semibold text-sm ${
                          v === 0 ? 'bg-figma-soft text-black' : v >= 10 ? 'bg-black text-white' : v >= 5 ? 'bg-figma-pink text-black' : 'bg-figma-pink text-black'
                        }`}>
                          {v}
                        </div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center gap-3 mt-4 text-sm text-black">
            <div className="flex items-center gap-1.5"><div className="w-3 h-3 bg-figma-soft rounded" /><span>None</span></div>
            <div className="flex items-center gap-1.5"><div className="w-3 h-3 bg-figma-pink rounded" /><span>Low (1-4)</span></div>
            <div className="flex items-center gap-1.5"><div className="w-3 h-3 bg-figma-pink rounded" /><span>Medium (5-9)</span></div>
            <div className="flex items-center gap-1.5"><div className="w-3 h-3 bg-black rounded" /><span>High (10+)</span></div>
          </div>
        </Card>
      )}
    </div>
  )
}
