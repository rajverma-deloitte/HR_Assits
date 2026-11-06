import React, { useState } from 'react'
import { Badge, Button, Card, ProgressBar, Modal, Tabs, Input } from '../components/ui'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'

const intents = [
  { id: 'refund', name: 'Refund Issue', examples: 284, accuracy: 94.2, frequency: 28, color: '#000000', misclassified: 16 },
  { id: 'delivery', name: 'Delivery Delay', examples: 231, accuracy: 91.8, frequency: 22, color: '#C5B0F4', misclassified: 19 },
  { id: 'account', name: 'Account Access', examples: 198, accuracy: 96.1, frequency: 18, color: '#1F1D3D', misclassified: 8 },
  { id: 'wrong-item', name: 'Wrong Item', examples: 156, accuracy: 89.4, frequency: 14, color: '#1EA64A', misclassified: 17 },
  { id: 'payment', name: 'Payment Failure', examples: 142, accuracy: 92.7, frequency: 11, color: '#F3C9B6', misclassified: 10 },
  { id: 'subscription', name: 'Subscription Issue', examples: 98, accuracy: 88.3, frequency: 7, color: '#FF3D8B', misclassified: 11 },
]

const confusionData = [
  { intent: 'Refund', refund: 94, delivery: 2, account: 1, payment: 3 },
  { intent: 'Delivery', refund: 4, delivery: 92, account: 1, payment: 3 },
  { intent: 'Account', refund: 1, delivery: 0, account: 96, payment: 3 },
  { intent: 'Payment', refund: 5, delivery: 1, account: 2, payment: 92 },
]

export default function IntentClassification() {
  const [selectedIntent, setSelectedIntent] = useState(intents[0])
  const [tab, setTab] = useState('library')
  const [createModal, setCreateModal] = useState(false)

  return (
    <div className="px-6 py-12 lg:px-12 lg:py-16 space-y-12 max-w-7xl mx-auto">
      <div className="editorial-section bg-figma-lilac flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="editorial-eyebrow mb-3">Understanding</div>
          <h1 className="editorial-page-title text-black">Intent Classification Center</h1>
          <p className="text-lg font-light text-black mt-3">Manage, evaluate, and improve intent detection</p>
        </div>
        <Button variant="primary" size="sm" onClick={() => setCreateModal(true)}
          icon={<svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>}>
          New Intent
        </Button>
      </div>

      <Tabs
        tabs={[
          { id: 'library', label: 'Intent Library' },
          { id: 'confusion', label: 'Confusion Matrix' },
          { id: 'performance', label: 'Performance Table' },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'library' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Intent list */}
          <div className="space-y-2">
            {intents.map(intent => (
              <button key={intent.id} onClick={() => setSelectedIntent(intent)}
                className={`w-full text-left p-4 rounded-lg border transition-all cursor-pointer ${selectedIntent.id === intent.id ? 'border-black bg-figma-lilac' : 'border-figma-hairline bg-white hover:border-figma-hairline'}`}>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full" style={{ background: intent.color }} />
                    <span className="text-sm font-medium text-black">{intent.name}</span>
                  </div>
                  <span className={`text-xs font-semibold ${intent.accuracy >= 93 ? 'text-black' : intent.accuracy >= 90 ? 'text-black' : 'text-black'}`}>
                    {intent.accuracy}%
                  </span>
                </div>
                <ProgressBar value={intent.accuracy} color={intent.accuracy >= 93 ? 'emerald' : intent.accuracy >= 90 ? 'amber' : 'rose'} />
                <div className="flex items-center justify-between mt-2">
                  <span className="text-sm text-black">{intent.examples} examples</span>
                  <span className="text-sm text-black">{intent.frequency}% of volume</span>
                </div>
              </button>
            ))}
          </div>

          {/* Intent detail */}
          <div className="lg:col-span-2 space-y-4">
            <Card className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-xl font-bold text-black">{selectedIntent.name}</h3>
                  <p className="text-lg font-light text-black mt-3">{selectedIntent.examples} labeled examples · {selectedIntent.misclassified} misclassifications</p>
                </div>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm">Merge Intent</Button>
                  <Button variant="secondary" size="sm">Edit</Button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4 mb-5">
                <div className="bg-figma-soft rounded-lg p-3 text-center">
                  <div className="text-xl font-semibold text-black">{selectedIntent.accuracy}%</div>
                  <div className="text-lg font-light text-black mt-3">Accuracy</div>
                </div>
                <div className="bg-figma-soft rounded-lg p-3 text-center">
                  <div className="text-xl font-semibold text-black">{selectedIntent.frequency}%</div>
                  <div className="text-lg font-light text-black mt-3">Frequency</div>
                </div>
                <div className="bg-figma-soft rounded-lg p-3 text-center">
                  <div className="text-xl font-semibold text-black">{selectedIntent.misclassified}</div>
                  <div className="text-lg font-light text-black mt-3">Misclassified</div>
                </div>
              </div>

              <div className="text-xs font-semibold text-black uppercase tracking-wide mb-3">Example Messages</div>
              <div className="space-y-2">
                {[
                  "I need a full refund for my order immediately",
                  "My package still hasn't arrived and it's been 3 weeks",
                  "I was charged for an item that was out of stock",
                ].map((ex, i) => (
                  <div key={i} className="flex items-start gap-3 p-3 bg-figma-soft rounded-lg">
                    <div className="w-1.5 h-1.5 rounded-full mt-1.5 shrink-0" style={{ background: selectedIntent.color }} />
                    <span className="text-sm text-black">{ex}</span>
                  <Badge variant="success" size="sm">Pass</Badge>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-6">
              <div className="text-xs font-semibold text-black uppercase tracking-wide mb-4">Misclassifications</div>
              <div className="space-y-2">
                {[
                  { msg: "The delivery guy was very rude", predicted: 'Delivery Delay', actual: 'Other', conf: 61 },
                  { msg: "My account shows wrong purchase history", predicted: selectedIntent.name, actual: 'Account Access', conf: 74 },
                ].map((m, i) => (
                  <div key={i} className="p-3 rounded-lg border border-figma-hairline bg-figma-pink">
                    <div className="text-sm text-black mb-2">"{m.msg}"</div>
                    <div className="flex gap-3 text-sm">
                      <div><span className="text-black">Predicted: </span><Badge variant="danger" size="sm">{m.predicted}</Badge></div>
                      <div><span className="text-black">Expected: </span><Badge variant="success" size="sm">{m.actual}</Badge></div>
                      <div><span className="text-black">Conf: </span><span className="text-black">{m.conf}%</span></div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === 'confusion' && (
        <Card className="p-6">
          <div className="text-sm font-semibold text-black mb-1">Intent Confusion Matrix</div>
          <div className="text-sm text-black mb-6">Percentage correctly classified (diagonal) vs misclassified (off-diagonal)</div>
          <div className="overflow-x-auto">
            <table className="text-sm text-center">
              <thead>
                <tr>
                  <th className="w-28 text-left text-black font-medium pb-3 pr-4">Predicted →</th>
                  {['Refund', 'Delivery', 'Account', 'Payment'].map(h => (
                    <th key={h} className="w-24 text-black font-medium pb-3 px-2">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {confusionData.map(row => (
                  <tr key={row.intent}>
                    <td className="text-left text-black font-medium py-2 pr-4">{row.intent}</td>
                    {[row.refund, row.delivery, row.account, row.payment].map((v, ci) => (
                      <td key={ci} className="py-2 px-2">
                        <div className={`w-16 h-10 mx-auto rounded-lg flex items-center justify-center font-mono font-semibold text-sm ${
                          v >= 90 ? 'bg-black text-white' : v >= 5 ? 'bg-figma-pink text-black' : 'bg-figma-soft text-black'
                        }`}>
                          {v}%
                        </div>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'performance' && (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-figma-hairline">
                  {['Intent', 'Examples', 'Accuracy', 'Volume Share', 'Misclassified', 'Status'].map(h => (
                    <th key={h} className="text-left text-xs font-medium text-black uppercase tracking-wide px-5 py-3">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-figma-hairline-soft">
                {intents.map(intent => (
                  <tr key={intent.id} className="hover:bg-figma-soft">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full" style={{ background: intent.color }} />
                        <span className="font-medium text-black">{intent.name}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-black">{intent.examples}</td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2">
                        <div className="w-16 h-1.5 bg-figma-soft rounded-full overflow-hidden">
                          <div className="h-full bg-black rounded-full" style={{ width: `${intent.accuracy}%` }} />
                        </div>
                        <span className="text-black">{intent.accuracy}%</span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-black">{intent.frequency}%</td>
                    <td className="px-5 py-3.5">
                      <Badge variant={intent.misclassified > 15 ? 'danger' : 'warning'} size="sm">{intent.misclassified}</Badge>
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge variant={intent.accuracy >= 93 ? 'success' : intent.accuracy >= 90 ? 'warning' : 'danger'}>
                        {intent.accuracy >= 93 ? 'Excellent' : intent.accuracy >= 90 ? 'Good' : 'Needs Work'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={createModal} onClose={() => setCreateModal(false)} title="Create New Intent">
        <div className="space-y-4">
          <div>
            <label className="text-sm font-medium text-black mb-1.5 block">Intent Name</label>
            <Input placeholder="e.g. Technical Support" />
          </div>
          <div>
            <label className="text-sm font-medium text-black mb-1.5 block">Description</label>
            <textarea className="w-full bg-white border border-figma-hairline rounded-md px-3.5 py-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-black/20" rows={3} placeholder="Describe when this intent applies..." />
          </div>
          <div>
            <label className="text-sm font-medium text-black mb-1.5 block">Example Messages (one per line)</label>
            <textarea className="w-full bg-white border border-figma-hairline rounded-md px-3.5 py-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-black/20" rows={4} placeholder="My device is not charging&#10;Screen stopped working&#10;App keeps crashing" />
          </div>
          <div className="flex gap-2 pt-2">
            <Button variant="secondary" className="flex-1" onClick={() => setCreateModal(false)}>Cancel</Button>
            <Button variant="primary" className="flex-1">Create Intent</Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
