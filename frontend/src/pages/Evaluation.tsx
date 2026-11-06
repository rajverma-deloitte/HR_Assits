import React, { useState } from 'react'
import { Badge, Button, Card, ProgressBar, Tabs } from '../components/ui'
import { RadarChart, Radar, PolarGrid, PolarAngleAxis, ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, BarChart, Bar, Legend } from 'recharts'

const metrics = [
  { label: 'Intent Accuracy', value: 92.4, prev: 90.6, target: 95 },
  { label: 'Precision', value: 91.8, prev: 89.4, target: 94 },
  { label: 'Recall', value: 93.1, prev: 91.2, target: 95 },
  { label: 'F1 Score', value: 92.4, prev: 90.3, target: 94.5 },
]

const replyMetrics = [
  { label: 'Quality Score', value: 88.1, prev: 84.9 },
  { label: 'Human Agreement', value: 91.2, prev: 89.1 },
  { label: 'Helpfulness', value: 87.4, prev: 85.2 },
]

const escalationMetrics = [
  { label: 'Correct Escalation', value: 94.7, status: 'excellent' },
  { label: 'False Escalation', value: 3.1, status: 'warning' },
  { label: 'Missed Escalation', value: 2.2, status: 'warning' },
]

const radarData = [
  { metric: 'Accuracy', current: 92, baseline: 78, rulebased: 65 },
  { metric: 'Precision', current: 92, baseline: 76, rulebased: 60 },
  { metric: 'Recall', current: 93, baseline: 74, rulebased: 62 },
  { metric: 'F1', current: 92, baseline: 75, rulebased: 61 },
  { metric: 'Quality', current: 88, baseline: 62, rulebased: 45 },
  { metric: 'Agreement', current: 91, baseline: 68, rulebased: 50 },
]

const trendData = [
  { month: 'Aug', accuracy: 87, quality: 82, agreement: 84 },
  { month: 'Sep', accuracy: 88, quality: 83, agreement: 85 },
  { month: 'Oct', accuracy: 89, quality: 85, agreement: 86 },
  { month: 'Nov', accuracy: 90, quality: 86, agreement: 88 },
  { month: 'Dec', accuracy: 91, quality: 87, agreement: 89 },
  { month: 'Jan', accuracy: 92, quality: 88, agreement: 91 },
]

export default function Evaluation() {
  const [tab, setTab] = useState('overview')

  return (
    <div className="px-6 py-12 lg:px-12 lg:py-16 space-y-12 max-w-7xl mx-auto">
      <div className="editorial-section bg-figma-mint flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="editorial-eyebrow mb-3">Model quality</div>
          <h1 className="editorial-page-title text-black">Evaluation & Analytics</h1>
          <p className="text-lg font-light text-black mt-3">AI system performance metrics and benchmarking</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm">Export Report</Button>
          <Button variant="primary" size="sm">Run New Evaluation</Button>
        </div>
      </div>

      <Tabs
        tabs={[
          { id: 'overview', label: 'Overview' },
          { id: 'comparison', label: 'Model Comparison' },
          { id: 'trends', label: 'Trends' },
        ]}
        active={tab}
        onChange={setTab}
      />

      {tab === 'overview' && (
        <div className="space-y-6">
          {/* Intent metrics */}
          <Card className="p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <div className="text-sm font-semibold text-black">Intent Classification Metrics</div>
                <div className="text-lg font-light text-black mt-3">Evaluated on 12,847 labeled conversations</div>
              </div>
              <Badge variant="success">Last run 2h ago</Badge>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {metrics.map(m => (
                <div key={m.label} className="bg-figma-soft rounded-lg p-4">
                  <div className="text-sm text-black mb-2">{m.label}</div>
                  <div className="text-2xl font-semibold text-black mb-1">{m.value}%</div>
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm text-black font-medium">+{(m.value - m.prev).toFixed(1)}%</span>
                    <span className="text-sm text-black">vs prev</span>
                  </div>
                  <div className="mt-3">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-sm text-black">Target: {m.target}%</span>
                      <span className="text-xs text-black">{m.value}/{m.target}</span>
                    </div>
                    <ProgressBar value={m.value} max={m.target} color={m.value >= m.target * 0.97 ? 'emerald' : m.value >= m.target * 0.93 ? 'indigo' : 'amber'} />
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Reply metrics */}
            <Card className="p-6">
              <div className="text-xl font-bold text-black mb-4">Reply Generation Metrics</div>
              <div className="space-y-4">
                {replyMetrics.map(m => (
                  <div key={m.label}>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-sm text-black">{m.label}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-black font-medium">+{(m.value - m.prev).toFixed(1)}%</span>
                        <span className="text-sm font-semibold text-black">{m.value}%</span>
                      </div>
                    </div>
                    <ProgressBar value={m.value} color="indigo" />
                  </div>
                ))}
              </div>
            </Card>

            {/* Escalation metrics */}
            <Card className="p-6">
              <div className="text-xl font-bold text-black mb-4">Escalation Decision Metrics</div>
              <div className="space-y-4">
                {escalationMetrics.map(m => (
                  <div key={m.label} className={`p-3 rounded-lg ${m.status === 'excellent' ? 'bg-figma-mint' : 'bg-figma-cream'}`}>
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-black">{m.label}</span>
                      <div className="flex items-center gap-2">
                        <span className={`text-lg font-semibold ${m.status === 'excellent' ? 'text-black' : 'text-black'}`}>{m.value}%</span>
                        <Badge variant={m.status === 'excellent' ? 'success' : 'warning'} size="sm">{m.status}</Badge>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === 'comparison' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {[
              { label: 'Current AI System', accuracy: '92.4%', quality: '88.1%', badge: 'success', note: 'GPT-4o-mini · RAG · Fine-tuned' },
              { label: 'Baseline Model', accuracy: '78.3%', quality: '62.0%', badge: 'warning', note: 'GPT-3.5-turbo · Zero-shot' },
              { label: 'Rule-Based System', accuracy: '65.1%', quality: '45.0%', badge: 'danger', note: 'Regex patterns · No AI' },
            ].map(s => (
              <Card key={s.label} className="p-5">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-sm font-semibold text-black">{s.label}</span>
                  <Badge variant={s.badge as any}>{s.accuracy}</Badge>
                </div>
                <div className="text-xs text-black mb-3 font-mono">{s.note}</div>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span className="text-black">Intent Accuracy</span>
                    <span className="text-black">{s.accuracy}</span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-black">Reply Quality</span>
                    <span className="font-mono text-black">{s.quality}</span>
                  </div>
                </div>
              </Card>
            ))}
          </div>

          <Card className="p-6">
            <div className="text-sm font-semibold text-black mb-6">Radar Comparison</div>
            <ResponsiveContainer width="100%" height={300}>
              <RadarChart data={radarData}>
                <PolarGrid stroke="#E6E6E6" />
                <PolarAngleAxis dataKey="metric" tick={{ fontSize: 12, fill: '#000000' }} />
                <Radar name="Current AI" dataKey="current" stroke="#000000" fill="#000000" fillOpacity={0.2} />
                <Radar name="Baseline" dataKey="baseline" stroke="#F3C9B6" fill="#F3C9B6" fillOpacity={0.1} />
                <Radar name="Rule-Based" dataKey="rulebased" stroke="#FF3D8B" fill="#FF3D8B" fillOpacity={0.1} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #E6E6E6' }} />
              </RadarChart>
            </ResponsiveContainer>
          </Card>
        </div>
      )}

      {tab === 'trends' && (
        <Card className="p-6">
          <div className="text-sm font-semibold text-black mb-1">6-Month Performance Trends</div>
          <div className="text-sm text-black mb-5">Accuracy, quality, and human agreement over time</div>
          <ResponsiveContainer width="100%" height={300}>
            <LineChart data={trendData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#F1F1F1" vertical={false} />
              <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#000000' }} axisLine={false} tickLine={false} />
              <YAxis domain={[80, 95]} tick={{ fontSize: 12, fill: '#000000' }} axisLine={false} tickLine={false} unit="%" />
              <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8, border: '1px solid #E6E6E6' }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line type="monotone" dataKey="accuracy" stroke="#000000" strokeWidth={2} dot={{ r: 3 }} name="Intent Accuracy" />
              <Line type="monotone" dataKey="quality" stroke="#1EA64A" strokeWidth={2} dot={{ r: 3 }} name="Reply Quality" />
              <Line type="monotone" dataKey="agreement" stroke="#F3C9B6" strokeWidth={2} dot={{ r: 3 }} name="Human Agreement" />
            </LineChart>
          </ResponsiveContainer>
        </Card>
      )}
    </div>
  )
}
