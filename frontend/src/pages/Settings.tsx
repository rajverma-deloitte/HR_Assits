import React, { useState } from 'react'
import { Badge, Button, Card, Input, Select, Tabs } from '../components/ui'

export default function Settings() {
  const [tab, setTab] = useState('service')
  const [brand, setBrand] = useState('HR Assist')
  const [model, setModel] = useState('gpt-4o-mini')
  const [tempVal, setTempVal] = useState('0.3')
  const [maxTokens, setMaxTokens] = useState('512')
  const [threshold, setThreshold] = useState('0.75')

  return (
    <div className="mx-auto max-w-5xl space-y-12 px-6 py-12 lg:px-12 lg:py-16">
      <div className="editorial-section bg-figma-mint">
        <div className="editorial-eyebrow mb-3">People operations</div>
        <h1 className="editorial-page-title text-black">HR Service Settings</h1>
        <p className="text-lg font-light text-black mt-3">Manage HR assistant behavior and employee access</p>
      </div>

      <Tabs
        tabs={[
          { id: 'service', label: 'Service' },
          { id: 'model', label: 'AI model' },
          { id: 'prompts', label: 'Prompts' },
          { id: 'escalation', label: 'Escalation Rules' },
          { id: 'permissions', label: 'Permissions' },
          { id: 'audit', label: 'Audit Logs' },
          { id: 'api', label: 'API' },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'service' && (
        <div className="space-y-4">
          <Card className="p-6">
            <div className="text-xl font-bold text-black mb-4">HR Service</div>
            <div className="grid grid-cols-3 gap-3">
              {['HR Assist'].map(b => (
                <button key={b} onClick={() => setBrand(b)}
                  className={`p-4 rounded-lg border text-sm font-medium cursor-pointer transition-all ${brand === b ? 'border-black bg-figma-lilac text-black' : 'border-figma-hairline bg-white text-black hover:border-figma-hairline'}`}>
                  {b}
                  {brand === b && <div className="text-xs text-black mt-0.5 font-mono">Active</div>}
                </button>
              ))}
            </div>
          </Card>
          <Card className="p-6">
            <div className="text-xl font-bold text-black mb-4">HR Communication Guidelines</div>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-black mb-1.5 block">Tone</label>
                <Select value="professional" onChange={() => {}} options={[
                  { value: 'professional', label: 'Professional & Friendly' },
                  { value: 'formal', label: 'Formal' },
                  { value: 'casual', label: 'Casual' },
                ]} className="w-full" />
              </div>
              <div>
                <label className="text-sm font-medium text-black mb-1.5 block">Brand Guidelines</label>
                <textarea className="w-full bg-white border border-figma-hairline rounded-md px-3.5 py-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-black/20" rows={4}
                  defaultValue="Protect employee confidentiality. Do not invent company policies or employment facts. Escalate sensitive workplace, medical, legal, payroll, and accommodation matters to an HR specialist." />
              </div>
            </div>
          </Card>
        </div>
      )}

      {tab === 'model' && (
        <div className="space-y-4">
          <Card className="p-6">
            <div className="text-xl font-bold text-black mb-4">HR Assistant Model</div>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-medium text-black mb-1.5 block">Model</label>
                <Select value={model} onChange={setModel} options={[
                  { value: 'gpt-4o-mini', label: 'GPT-4o Mini (Recommended)' },
                  { value: 'gpt-4o', label: 'GPT-4o' },
                  { value: 'claude-sonnet-5', label: 'Claude Sonnet 5' },
                  { value: 'claude-haiku-4-5', label: 'Claude Haiku 4.5' },
                ]} className="w-full" />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-black mb-1.5 block">Temperature</label>
                  <Input value={tempVal} onChange={setTempVal} type="number" />
                  <div className="text-sm text-black mt-1">0 = deterministic, 1 = creative</div>
                </div>
                <div>
                  <label className="text-sm font-medium text-black mb-1.5 block">Max Tokens</label>
                  <Input value={maxTokens} onChange={setMaxTokens} type="number" />
                </div>
              </div>
              <div>
                <label className="text-sm font-medium text-black mb-1.5 block">Embedding Model</label>
                <Select value="text-embedding-3-small" onChange={() => {}} options={[
                  { value: 'text-embedding-3-small', label: 'text-embedding-3-small' },
                  { value: 'text-embedding-3-large', label: 'text-embedding-3-large' },
                ]} className="w-full" />
              </div>
              <div className="flex items-center justify-between pt-2">
                <div className="flex items-center gap-2">
                  <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                  <span className="text-sm text-black">Model configured by deployment settings</span>
                </div>
                <Button variant="outline" size="sm">Test Connection</Button>
              </div>
            </div>
          </Card>
        </div>
      )}

      {tab === 'prompts' && (
        <div className="space-y-4">
          {[
            { label: 'HR Intent Classification', placeholder: 'Classify the employee HR request...' },
            { label: 'HR Response Generation', placeholder: 'You are a confidential HR assistant...' },
            { label: 'Sensitive HR Escalation', placeholder: 'Determine whether this request needs confidential HR review...' },
          ].map(p => (
            <Card key={p.label} className="p-5">
              <div className="flex items-center justify-between mb-3">
                <div className="text-sm font-semibold text-black">{p.label}</div>
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm">Reset</Button>
                  <Button variant="secondary" size="sm">Save</Button>
                </div>
              </div>
              <textarea className="w-full bg-white border border-figma-hairline rounded-md px-3.5 py-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-black/20" rows={5}
                placeholder={p.placeholder} />
            </Card>
          ))}
        </div>
      )}

      {tab === 'escalation' && (
        <div className="space-y-4">
          <Card className="p-6">
            <div className="text-xl font-bold text-black mb-4">Escalation Rules</div>
            <div className="space-y-3">
              {[
                  { rule: 'Review when HR classification confidence is low', value: threshold, type: 'threshold', setValue: setThreshold },
              ].map(r => (
                <div key={r.rule} className="flex items-center justify-between p-3 bg-figma-soft rounded-lg">
                  <span className="text-sm text-black">{r.rule}</span>
                  <Input value={r.value} onChange={r.setValue} type="number" className="w-24" />
                </div>
              ))}
              {[
                { label: 'Escalate workplace relations concerns', enabled: true },
                { label: 'Escalate medical and accommodation requests', enabled: true },
                { label: 'Escalate payroll discrepancies', enabled: true },
                { label: 'Escalate legal or safety concerns', enabled: true },
                { label: 'Escalate sensitive employee records', enabled: true },
              ].map(r => (
                <label key={r.label} className="flex items-center justify-between p-3 bg-figma-soft rounded-lg cursor-pointer">
                  <span className="text-sm text-black">{r.label}</span>
                  <div className={`relative w-10 h-5 rounded-full transition-colors ${r.enabled ? 'bg-black' : 'bg-figma-soft'}`}>
                    <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${r.enabled ? 'translate-x-5' : 'translate-x-0.5'}`} />
                  </div>
                </label>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === 'permissions' && (
        <Card className="p-6">
          <div className="text-xl font-bold text-black mb-4">User Permissions</div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-figma-hairline">
                  {['User', 'Role', 'Review', 'Approve', 'Configure', 'Admin'].map(h => (
                    <th key={h} className="text-left text-xs font-medium text-black uppercase tracking-wide px-3 py-2">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-figma-hairline-soft">
                {[
                  { name: 'HR Administrator', role: 'Admin', review: true, approve: true, configure: true, admin: true },
                  { name: 'HR Reviewer', role: 'Reviewer', review: true, approve: true, configure: false, admin: false },
                  { name: 'People Services', role: 'Reviewer', review: true, approve: false, configure: false, admin: false },
                  { name: 'HR Observer', role: 'Viewer', review: true, approve: false, configure: false, admin: false },
                ].map(u => (
                  <tr key={u.name} className="hover:bg-figma-soft">
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-figma-lilac flex items-center justify-center text-sm font-semibold text-black">
                          {u.name.split(' ').map(n => n[0]).join('')}
                        </div>
                        <span className="text-black">{u.name}</span>
                      </div>
                    </td>
                    <td className="px-3 py-3"><Badge variant="outline" size="sm">{u.role}</Badge></td>
                    {[u.review, u.approve, u.configure, u.admin].map((p, i) => (
                      <td key={i} className="px-3 py-3">
                        {p ? <span className="text-black">Allowed</span> : <span className="text-black">—</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'audit' && (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-figma-hairline">
                  {['Timestamp', 'User', 'Action', 'Resource', 'Status'].map(h => (
                    <th key={h} className="text-left text-xs font-medium text-black uppercase tracking-wide px-5 py-3">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-figma-hairline-soft">
                {[
                  { time: '2026-11-23 14:32', user: 'HR Administrator', action: 'Review employee request', resource: 'HR-1021', status: 'success' },
                  { time: '2026-11-23 13:18', user: 'HR Reviewer', action: 'Link employee account', resource: 'ASQ00001', status: 'success' },
                  { time: '2026-11-23 12:44', user: 'People Services', action: 'Update HR guidance', resource: 'HR assistant', status: 'success' },
                  { time: '2026-11-23 11:32', user: 'HR Administrator', action: 'Review employee profile', resource: 'ASQ00009', status: 'success' },
                  { time: '2026-11-23 10:15', user: 'HR Observer', action: 'View HR dashboard', resource: 'HR metrics', status: 'success' },
                ].map((log, i) => (
                  <tr key={i} className="hover:bg-figma-soft">
                    <td className="px-5 py-3 font-mono text-xs text-black">{log.time}</td>
                    <td className="px-5 py-3 text-black">{log.user}</td>
                    <td className="px-5 py-3 text-black font-medium">{log.action}</td>
                    <td className="px-5 py-3 text-black font-mono text-xs">{log.resource}</td>
                    <td className="px-5 py-3"><Badge variant="success" size="sm">{log.status}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'api' && (
        <div className="space-y-4">
          <Card className="p-6">
            <div className="text-xl font-bold text-black mb-4">API Integrations</div>
            <div className="space-y-3">
              {[
                { name: 'OpenAI', key: 'sk-...4a8f', status: 'connected' },
                { name: 'Anthropic', key: 'sk-ant-...9k2p', status: 'connected' },
                { name: 'Pinecone', key: 'pc-...7m3n', status: 'connected' },
                { name: 'Slack Webhook', key: 'https://hooks.slack.com/...', status: 'disconnected' },
              ].map(api => (
                <div key={api.name} className="flex items-center justify-between p-3 bg-figma-soft rounded-lg">
                  <div>
                    <div className="text-sm font-medium text-black">{api.name}</div>
                    <div className="text-xs font-mono text-black">{api.key}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={api.status === 'connected' ? 'success' : 'danger'} size="sm">{api.status}</Badge>
                    <Button variant="ghost" size="sm">Edit</Button>
                  </div>
                </div>
              ))}
            </div>
            <Button variant="outline" size="sm" className="mt-3">Add Integration</Button>
          </Card>
        </div>
      )}

      <div className="flex justify-end gap-2 pt-2">
        <Button variant="secondary">Cancel</Button>
        <Button variant="primary">Save Changes</Button>
      </div>
    </div>
  )
}
