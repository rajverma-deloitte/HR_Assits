import React, { useState } from 'react'
import { Badge, Button, Card, Input, Select, RiskMeter } from '../components/ui'

const queue = [
  { id: 'HR-881', priority: 'urgent', message: "I am concerned about retaliation after reporting a safety issue.", reason: 'Confidential workplace concern', risk: 'critical' as const, assigned: 'HR Reviewer', status: 'in-review', age: '15m' },
  { id: 'HR-880', priority: 'high', message: "My latest payslip does not reflect the approved compensation change.", reason: 'Payroll discrepancy', risk: 'high' as const, assigned: null, status: 'open', age: '23m' },
  { id: 'HR-879', priority: 'high', message: "I would like to discuss a workplace accommodation.", reason: 'Accommodation review', risk: 'high' as const, assigned: 'People Services', status: 'in-review', age: '41m' },
  { id: 'HR-878', priority: 'medium', message: "My leave balance does not include my approved absence.", reason: 'Employee record verification', risk: 'medium' as const, assigned: 'HR Reviewer', status: 'in-review', age: '1h 2m' },
  { id: 'HR-877', priority: 'medium', message: "Where can I find the professional development benefit?", reason: 'Benefits guidance', risk: 'medium' as const, assigned: null, status: 'open', age: '1h 18m' },
  { id: 'HR-876', priority: 'low', message: "I need help finding the annual leave request form.", reason: 'HR process guidance', risk: 'low' as const, assigned: 'People Services', status: 'resolved', age: '2h 5m' },
]

const priorityColors: Record<string, string> = {
  urgent: 'text-black bg-figma-pink',
  high: 'text-black bg-figma-coral',
  medium: 'text-black bg-figma-cream',
  low: 'text-black bg-figma-soft',
}

export default function HumanReview() {
  const [selected, setSelected] = useState(queue[0])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('all')
  const [bulkSelected, setBulkSelected] = useState<string[]>([])

  const filtered = queue.filter(q =>
    (filter === 'all' || q.status === filter) &&
    q.message.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="px-6 py-12 lg:px-12 lg:py-16 space-y-12 max-w-7xl mx-auto">
      <div className="editorial-section bg-figma-coral flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="editorial-eyebrow mb-3">Confidential employee requests</div>
          <h1 className="editorial-page-title text-black">HR Review Queue</h1>
          <p className="text-lg font-light text-black mt-3">Employee requests requiring specialist review</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex gap-2 text-center">
            <div className="px-4 py-3 bg-white rounded-md">
              <div className="text-sm font-semibold text-black">3</div>
              <div className="text-sm text-black">Urgent</div>
            </div>
            <div className="px-4 py-3 bg-white rounded-md">
              <div className="text-sm font-semibold text-black">8</div>
              <div className="text-sm text-black">Pending</div>
            </div>
            <div className="px-4 py-3 bg-white rounded-md">
              <div className="text-sm font-semibold text-black">24</div>
              <div className="text-sm text-black">Total</div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Queue table */}
        <div className="lg:col-span-2">
          <Card>
            <div className="p-4 border-b border-figma-hairline-soft flex flex-wrap gap-3">
              <Input placeholder="Search queue..." value={search} onChange={setSearch} className="w-56"
                icon={<svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" /></svg>}
              />
              <Select value={filter} onChange={setFilter} options={[
                { value: 'all', label: 'All Status' },
                { value: 'open', label: 'Open' },
                { value: 'in-review', label: 'In Review' },
                { value: 'resolved', label: 'Resolved' },
              ]} />

              {bulkSelected.length > 0 && (
                <div className="flex items-center gap-2 ml-auto">
                  <span className="text-sm text-black">{bulkSelected.length} selected</span>
                  <Button variant="secondary" size="sm">Assign</Button>
                  <Button variant="primary" size="sm">Approve</Button>
                </div>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-figma-hairline">
                    <th className="px-4 py-3 w-10">
                      <input type="checkbox" className="accent-black" onChange={e => setBulkSelected(e.target.checked ? queue.map(q => q.id) : [])} />
                    </th>
                    {['Priority', 'ID', 'Message', 'Reason', 'Risk', 'Assigned', 'Status', 'Age'].map(h => (
                      <th key={h} className="text-left text-xs font-medium text-black uppercase tracking-wide px-3 py-3">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-figma-hairline-soft">
                  {filtered.map(item => (
                    <tr
                      key={item.id}
                      onClick={() => setSelected(item)}
                      className={`cursor-pointer hover:bg-figma-soft transition-colors ${selected.id === item.id ? 'bg-figma-lilac' : ''}`}
                    >
                      <td className="px-4 py-3.5" onClick={e => e.stopPropagation()}>
                        <input type="checkbox" className="accent-black" checked={bulkSelected.includes(item.id)}
                          onChange={() => setBulkSelected(s => s.includes(item.id) ? s.filter(x => x !== item.id) : [...s, item.id])} />
                      </td>
                      <td className="px-3 py-3.5">
                        <span className={`text-xs font-semibold uppercase px-2 py-0.5 rounded-md ${priorityColors[item.priority]}`}>
                          {item.priority}
                        </span>
                      </td>
                      <td className="px-3 py-3.5 font-mono text-xs text-black">{item.id}</td>
                      <td className="px-3 py-3.5 max-w-xs">
                        <span className="text-sm text-black line-clamp-1">{item.message}</span>
                      </td>
                      <td className="px-3 py-3.5"><Badge variant="outline" size="sm">{item.reason}</Badge></td>
                      <td className="px-3 py-3.5">
                        <Badge variant={item.risk === 'critical' ? 'danger' : item.risk === 'high' ? 'warning' : item.risk === 'medium' ? 'info' : 'success'} size="sm">
                          {item.risk}
                        </Badge>
                      </td>
                      <td className="px-3 py-3.5 text-sm text-black">{item.assigned || <span className="text-black">—</span>}</td>
                      <td className="px-3 py-3.5">
                        <Badge variant={item.status === 'resolved' ? 'success' : item.status === 'in-review' ? 'info' : 'warning'} size="sm">
                          {item.status}
                        </Badge>
                      </td>
                      <td className="px-3 py-3.5 text-xs font-mono text-black">{item.age}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        {/* Detail panel */}
        <div className="space-y-4">
          <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm font-semibold text-black font-mono">{selected.id}</span>
              <span className={`text-xs font-semibold uppercase px-2 py-0.5 rounded-md ${priorityColors[selected.priority]}`}>
                {selected.priority}
              </span>
            </div>

            <div className="space-y-4">
              <div className="bg-figma-soft rounded-lg p-3">
                <div className="text-sm text-black mb-1.5">Employee request</div>
                <p className="text-sm text-black leading-relaxed">{selected.message}</p>
              </div>

              <div>
                <div className="text-sm text-black mb-2">Sensitivity assessment</div>
                <RiskMeter level={selected.risk} />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="text-sm text-black mb-1">Reason</div>
                  <Badge variant="warning" size="sm">{selected.reason}</Badge>
                </div>
                <div>
                  <div className="text-sm text-black mb-1">Age</div>
                  <span className="text-sm font-mono text-black">{selected.age}</span>
                </div>
              </div>

              {selected.assigned && (
                <div>
                  <div className="text-sm text-black mb-1">Assigned HR specialist</div>
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-full bg-figma-lilac flex items-center justify-center text-sm font-semibold text-black">
                      {selected.assigned.split(' ').map(n => n[0]).join('')}
                    </div>
                    <span className="text-sm text-black">{selected.assigned}</span>
                  </div>
                </div>
              )}

              <div className="space-y-2 pt-2">
                <Button variant="primary" size="sm" className="w-full">Mark reviewed</Button>
                <Button variant="outline" size="sm" className="w-full">Assign HR specialist</Button>
                <Button variant="danger" size="sm" className="w-full">Return for follow-up</Button>
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <div className="text-xs font-semibold text-black uppercase tracking-wide mb-3">Queue Health</div>
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-black">Avg resolution time</span>
                <span className="text-black">24 min</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-black">SLA compliance</span>
                <span className="text-black">96.2%</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-black">Oldest open case</span>
                <span className="text-black">3h 12m</span>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
