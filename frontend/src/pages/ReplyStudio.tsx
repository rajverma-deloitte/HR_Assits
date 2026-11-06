import React, { useState } from 'react'
import { Badge, Button, Card, ProgressBar } from '../components/ui'

const queries = [
  { id: 'Q-1', text: "I ordered an iPhone 15 Pro 2 weeks ago and still haven't received it. I'm very frustrated.", intent: 'Delivery Delay', confidence: 93 },
  { id: 'Q-2', text: "My Apple account was hacked and someone made purchases without my permission.", intent: 'Account Access', confidence: 97 },
  { id: 'Q-3', text: "The refund I requested 5 days ago hasn't appeared in my account yet.", intent: 'Refund Issue', confidence: 91 },
]

const retrievedExamples = [
  { id: 'EX-4821', text: "My package has been delayed for over a week now. Where is it?", response: "We sincerely apologize for the delay. We've escalated your case and your order will arrive within 2 business days. You'll receive a tracking update shortly.", similarity: 96 },
  { id: 'EX-3904', text: "I haven't received my order that was supposed to arrive last week.", response: "Sorry for the inconvenience! We're investigating the delay and will provide a full update within 24 hours. As compensation, we're adding store credit to your account.", similarity: 89 },
  { id: 'EX-2187', text: "My shipment has been stuck in transit for 10 days.", response: "We apologize for this shipping issue. We've filed a trace with our carrier and can offer a replacement or full refund if the package isn't delivered within 48 hours.", similarity: 84 },
]

const qualityIndicators = [
  { label: 'Helpful', score: 91, color: 'indigo' },
  { label: 'Accurate', score: 96, color: 'emerald' },
  { label: 'Empathetic', score: 88, color: 'violet' },
  { label: 'Brand Compliant', score: 100, color: 'blue' },
  { label: 'Safe', score: 100, color: 'emerald' },
]

const aiReply = "I completely understand your frustration, and I sincerely apologize for the delay with your iPhone 15 Pro order. This is not the experience we want for our customers.\n\nI've immediately escalated your case to our logistics team and placed a priority trace on your shipment. Here's what will happen next:\n\n• You'll receive a shipping update within 2 hours\n• If the package cannot be located, we'll ship a replacement via express delivery\n• As an apology for this experience, we're adding a $25 Apple Store credit to your account\n\nIs there anything else I can help you with today?"

export default function ReplyStudio() {
  const [selected, setSelected] = useState(queries[0])
  const [editedReply, setEditedReply] = useState(aiReply)
  const [version, setVersion] = useState(1)

  return (
    <div className="px-6 py-12 lg:px-12 lg:py-16 space-y-12 max-w-7xl mx-auto">
      <div className="editorial-section bg-figma-cream flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="editorial-eyebrow mb-3">Grounded generation</div>
          <h1 className="editorial-page-title text-black">AI Reply Generation Studio</h1>
          <p className="text-lg font-light text-black mt-3">Review, edit, and approve AI-generated customer responses</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-black font-mono">Version {version}</span>
          <Button variant="outline" size="sm" onClick={() => setVersion(v => v + 1)}>Regenerate</Button>
          <Button variant="primary" size="sm">Approve All</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Query selector */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-black uppercase tracking-wide mb-3">Customer Queries</div>
          {queries.map(q => (
            <button key={q.id} onClick={() => setSelected(q)}
              className={`w-full text-left p-3.5 rounded-lg border cursor-pointer transition-all ${selected.id === q.id ? 'border-black bg-figma-lilac' : 'border-figma-hairline bg-white hover:border-figma-hairline'}`}>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-mono text-black">{q.id}</span>
                <Badge variant="outline" size="sm">{q.intent}</Badge>
              </div>
              <p className="text-sm text-black line-clamp-2">{q.text}</p>
              <div className="flex items-center gap-2 mt-2">
                <div className="flex-1 h-1 bg-figma-soft rounded-full overflow-hidden">
                  <div className="h-full bg-black rounded-full" style={{ width: `${q.confidence}%` }} />
                </div>
                <span className="text-xs text-black">{q.confidence}%</span>
              </div>
            </button>
          ))}
        </div>

        {/* Main content */}
        <div className="lg:col-span-2 space-y-4">
          {/* Customer query */}
          <Card className="p-6">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-6 h-6 rounded-full bg-figma-soft flex items-center justify-center text-sm font-semibold text-black">C</div>
              <div className="text-sm font-medium text-black">Customer Message</div>
              <Badge variant="purple">{selected.intent}</Badge>
            </div>
            <p className="text-sm text-black leading-relaxed">{selected.text}</p>
          </Card>

          {/* Retrieved examples */}
          <Card className="p-6">
            <div className="flex items-center justify-between mb-3">
              <div className="text-xs font-semibold text-black uppercase tracking-wide">Retrieved Historical Examples</div>
              <Badge variant="info">RAG</Badge>
            </div>
            <div className="space-y-3">
              {retrievedExamples.map(ex => (
                <div key={ex.id} className="p-3 bg-figma-soft rounded-lg border border-figma-hairline-soft">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-mono text-black">{ex.id}</span>
                    <div className="flex items-center gap-1">
                      <div className="w-2 h-2 rounded-full bg-emerald-400" />
                      <span className="text-xs text-black">{ex.similarity}% match</span>
                    </div>
                  </div>
                  <p className="text-sm text-black mb-2">"{ex.text}"</p>
                  <p className="text-sm text-black bg-figma-lilac rounded px-2 py-1">→ {ex.response}</p>
                </div>
              ))}
            </div>
          </Card>

          {/* AI Generated Reply */}
          <Card className="p-6">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="w-5 h-5 rounded-md bg-black flex items-center justify-center">
                  <svg className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="currentColor"><path d="M13 10V3L4 14h7v7l9-11h-7z"/></svg>
                </div>
                <div className="text-xs font-semibold text-black uppercase tracking-wide">AI Generated Reply</div>
              </div>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm">Compare</Button>
                <Button variant="ghost" size="sm">Copy</Button>
              </div>
            </div>
            <textarea
              value={editedReply}
              onChange={e => setEditedReply(e.target.value)}
              className="w-full text-sm text-black leading-relaxed resize-none border-0 outline-none bg-transparent font-sans"
              rows={12}
            />
            <div className="flex gap-2 pt-4 border-t border-figma-hairline-soft mt-2">
              <Button variant="secondary" size="sm" className="flex-1">Reject</Button>
              <Button variant="outline" size="sm" className="flex-1">Request Edit</Button>
              <Button variant="primary" size="sm" className="flex-1">Approve</Button>
            </div>
          </Card>
        </div>

        {/* Quality panel */}
        <div className="space-y-4">
          <Card className="p-6">
            <div className="text-xs font-semibold text-black uppercase tracking-wide mb-4">Quality Indicators</div>
            <div className="space-y-4">
              {qualityIndicators.map(q => (
                <div key={q.label}>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-sm text-black">{q.label}</span>
                    <span className={`text-xs font-semibold ${q.score >= 95 ? 'text-black' : q.score >= 85 ? 'text-black' : 'text-black'}`}>{q.score}%</span>
                  </div>
                  <ProgressBar value={q.score} color={q.score >= 95 ? 'emerald' : q.score >= 85 ? 'indigo' : 'amber'} />
                </div>
              ))}
            </div>
            <div className="mt-4 pt-4 border-t border-figma-hairline-soft">
              <div className="text-sm text-black mb-1">Overall Score</div>
              <div className="text-2xl font-semibold text-black">95.0%</div>
              <Badge variant="success" size="sm">Excellent</Badge>
            </div>
          </Card>

          <Card className="p-6">
            <div className="text-xs font-semibold text-black uppercase tracking-wide mb-3">Edge Case Flags</div>
            <div className="space-y-2">
              <div className="flex items-center gap-2 p-2 rounded-lg bg-figma-mint">
                <svg className="w-3.5 h-3.5 text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                <span className="text-sm text-black">No toxic language detected</span>
              </div>
              <div className="flex items-center gap-2 p-2 rounded-lg bg-figma-mint">
                <svg className="w-3.5 h-3.5 text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                <span className="text-sm text-black">No PII in response</span>
              </div>
              <div className="flex items-center gap-2 p-2 rounded-lg bg-figma-mint">
                <svg className="w-3.5 h-3.5 text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                <span className="text-sm text-black">Brand compliant</span>
              </div>
              <div className="flex items-center gap-2 p-2 rounded-lg bg-figma-cream">
                <svg className="w-3.5 h-3.5 text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01" /></svg>
                <span className="text-sm text-black">Review store credit amount</span>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
