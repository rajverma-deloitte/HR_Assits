import React, { useState } from 'react'

/* ── tiny primitives ─────────────────────────────────────────── */

function ConnectorArrow() {
  return (
    <div className="flex flex-col items-center py-3">
      <div className="w-px h-12 bg-figma-hairline" />
      <svg width="14" height="9" viewBox="0 0 14 9" fill="none">
        <path d="M7 9L0.0717964 0H13.9282L7 9Z" fill="#E6E6E6" />
      </svg>
    </div>
  )
}

function Divider() {
  return <div className="border-t border-dashed border-figma-hairline my-3" />
}

/* ── layer shell ─────────────────────────────────────────────── */
interface LayerProps {
  color: string          // tailwind color name, e.g. "violet"
  title: string
  subtitle: string
  icon: React.ReactNode
  children: React.ReactNode
}

const PALETTE: Record<string, {
  shell: string; header: string; badge: string
  tag: string; tagText: string; iconWrap: string
}> = {
  violet: {
    shell:    'border-transparent bg-figma-lilac',
    header:   'bg-figma-lilac',
    badge:    'bg-white text-black border-transparent',
    tag:      'bg-white',
    tagText:  'text-black',
    iconWrap: 'bg-black',
  },
  sky: {
    shell:    'border-transparent bg-figma-cream',
    header:   'bg-figma-cream',
    badge:    'bg-white text-black border-transparent',
    tag:      'bg-white',
    tagText:  'text-black',
    iconWrap: 'bg-black',
  },
  indigo: {
    shell:    'border-transparent bg-figma-coral',
    header:   'bg-figma-coral',
    badge:    'bg-white text-black border-transparent',
    tag:      'bg-white',
    tagText:  'text-black',
    iconWrap: 'bg-black',
  },
  emerald: {
    shell:    'border-transparent bg-figma-mint',
    header:   'bg-figma-mint',
    badge:    'bg-white text-black border-transparent',
    tag:      'bg-white',
    tagText:  'text-black',
    iconWrap: 'bg-black',
  },
  amber: {
    shell:    'border-transparent bg-figma-lime',
    header:   'bg-figma-lime',
    badge:    'bg-white text-black border-transparent',
    tag:      'bg-white',
    tagText:  'text-black',
    iconWrap: 'bg-black',
  },
  rose: {
    shell:    'border-transparent bg-figma-pink',
    header:   'bg-figma-pink',
    badge:    'bg-white text-black border-transparent',
    tag:      'bg-white',
    tagText:  'text-black',
    iconWrap: 'bg-black',
  },
  teal: {
    shell:    'border-transparent bg-figma-cream',
    header:   'bg-figma-cream',
    badge:    'bg-white text-black border-transparent',
    tag:      'bg-white',
    tagText:  'text-black',
    iconWrap: 'bg-black',
  },
  slate: {
    shell:    'border-figma-hairline bg-figma-soft',
    header:   'bg-figma-soft',
    badge:    'bg-white text-black border-figma-hairline',
    tag:      'bg-white',
    tagText:  'text-black',
    iconWrap: 'bg-black',
  },
}

function Layer({ color, title, subtitle, icon, children }: LayerProps) {
  const p = PALETTE[color]
  return (
    <div className={`mobile-color-block rounded-lg border ${p.shell} overflow-hidden`}>
      {/* header bar */}
      <div className={`${p.header} px-6 py-6 lg:px-12 lg:py-8 flex items-center gap-3`}>
        <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center text-black flex-shrink-0">
          {icon}
        </div>
        <div>
          <div className="text-black font-semibold text-lg tracking-tight">{title}</div>
          <div className="text-black text-xs font-mono tracking-widest uppercase">{subtitle}</div>
        </div>
      </div>
      {/* body */}
      <div className="px-6 py-6 lg:p-12">{children}</div>
    </div>
  )
}

/* ── pill / tag ──────────────────────────────────────────────── */
function Tag({ color, children }: { color: string; children: React.ReactNode }) {
  const p = PALETTE[color]
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-sm font-semibold border ${p.badge}`}>
      {children}
    </span>
  )
}

/* ── tech chip ───────────────────────────────────────────────── */
function TechChip({ label, color }: { label: string; color: string }) {
  const p = PALETTE[color]
  return (
    <div className={`${p.tag} ${p.tagText} rounded-lg px-3 py-1.5 text-sm font-semibold border border-current/10`}>
      {label}
    </div>
  )
}

/* ── page item (bullet) ──────────────────────────────────────── */
function BulletItem({ color, children }: { color: string; children: React.ReactNode }) {
  const p = PALETTE[color]
  return (
    <div className="flex items-start gap-2">
      <div className={`mt-1.5 w-1.5 h-1.5 rounded-full ${p.iconWrap} flex-shrink-0`} />
      <span className="text-sm text-black">{children}</span>
    </div>
  )
}

/* ── endpoint chip ───────────────────────────────────────────── */
function Endpoint({ path }: { path: string }) {
  return (
    <div className="flex items-center gap-2 rounded-lg bg-black px-3 py-1.5">
      <span className="text-black text-xs font-bold font-mono">POST</span>
      <span className="text-white text-xs font-mono">{path}</span>
    </div>
  )
}

/* ── agent card ──────────────────────────────────────────────── */
interface AgentCardProps {
  num: number
  title: string
  input: string
  output: string
  color: string
  icon: React.ReactNode
}

function AgentCard({ num, title, input, output, color, icon }: AgentCardProps) {
  const p = PALETTE[color]
  return (
    <div className={`rounded-lg border ${p.shell} overflow-hidden`}>
      <div className={`${p.header} px-4 py-2 flex items-center gap-2`}>
        <div className="w-6 h-6 rounded-full bg-white flex items-center justify-center text-black flex-shrink-0 text-sm font-bold">
          {num}
        </div>
        <div className="text-black text-sm font-semibold flex items-center gap-1.5">
          <span className="opacity-80">{icon}</span>
          {title}
        </div>
      </div>
      <div className="px-4 py-3 grid grid-cols-2 gap-3">
        <div>
          <div className="text-xs uppercase tracking-widest text-black font-semibold mb-1">Input</div>
          <div className="text-sm text-black">{input}</div>
        </div>
        <div>
          <div className="text-xs uppercase tracking-widest text-black font-semibold mb-1">Output</div>
          <div className="text-sm text-black">{output}</div>
        </div>
      </div>
    </div>
  )
}

/* ── rag row ─────────────────────────────────────────────────── */
function RAGRow({ icon, title, subtitle, color }: { icon: React.ReactNode; title: string; subtitle: string; color: string }) {
  const p = PALETTE[color]
  return (
    <div className="flex items-center gap-3">
      <div className={`w-9 h-9 rounded-full ${p.iconWrap} text-white flex items-center justify-center flex-shrink-0`}>
        {icon}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-semibold text-black">{title}</div>
        <div className="text-sm text-black">{subtitle}</div>
      </div>
    </div>
  )
}

/* ── icons ───────────────────────────────────────────────────── */
const ic = (d: string) => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d={d} />
  </svg>
)

const Icons = {
  monitor:  ic('M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z'),
  api:      ic('M8 9l3 3-3 3m5 0h3M5 20h14a2 2 0 002-2V6a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z'),
  workflow: ic('M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15'),
  agents:   ic('M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z'),
  llm:      ic('M13 10V3L4 14h7v7l9-11h-7z'),
  rag:      ic('M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z'),
  data:     ic('M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4'),
  storage:  ic('M5 12h14M5 12a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v4a2 2 0 01-2 2M5 12a2 2 0 00-2 2v4a2 2 0 002 2h14a2 2 0 002-2v-4a2 2 0 00-2-2'),
  tag:      ic('M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z'),
  search:   ic('M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z'),
  sparkle:  ic('M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z'),
  shield:   ic('M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z'),
  chart:    ic('M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z'),
  cube:     ic('M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4'),
  embed:    ic('M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7'),
  mongo:    ic('M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2z'),
  faiss:    ic('M9 3H5a2 2 0 00-2 2v4m6-6h10a2 2 0 012 2v4M9 3v18m0 0h10a2 2 0 002-2V9M9 21H5a2 2 0 01-2-2V9m0 0h18'),
}

/* ── workflow step row ────────────────────────────────────────── */
function WorkflowStep({ n, label, color }: { n: number; label: string; color: string }) {
  const p = PALETTE[color]
  return (
    <div className="flex items-center gap-3">
      <div className={`w-7 h-7 rounded-full ${p.iconWrap} text-white text-sm font-bold flex items-center justify-center flex-shrink-0 shadow`}>
        {n}
      </div>
      <div className={`flex-1 rounded-lg ${p.tag} ${p.tagText} px-3 py-2 text-sm font-semibold border border-current/10`}>
        {label}
      </div>
    </div>
  )
}

/* ══════════════════════════════════════════════════════════════ */
export default function SystemDiagram() {
  const [view, setView] = useState<'stack' | 'agents'>('stack')

  return (
    <div className="min-h-screen bg-white">
      {/* page header */}
      <div className="editorial-section bg-figma-cream mx-6 mt-12 lg:mx-12 lg:mt-16 flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-black flex items-center justify-center shadow">
            {Icons.cube}
          </div>
          <div>
            <div className="editorial-eyebrow mb-2">System documentation</div>
            <h1 className="editorial-page-title text-black">Tech Stack Architecture</h1>
            <p className="text-sm text-black mt-2">AI Customer Support Platform · Full System Overview</p>
          </div>
        </div>
        {/* tab toggle */}
        <div className="flex items-center gap-1 bg-figma-soft rounded-full p-1">
          {(['stack', 'agents'] as const).map(t => (
            <button
              key={t}
              onClick={() => setView(t)}
              className={`px-4 py-2 rounded-full text-sm font-semibold transition-all cursor-pointer ${
                view === t ? 'bg-black text-white' : 'text-black hover:bg-white'
              }`}
            >
              {t === 'stack' ? 'Layer Stack' : 'Agent Detail'}
            </button>
          ))}
        </div>
      </div>

      <div className="px-6 py-16 lg:px-12 lg:py-24 overflow-y-auto">
        {view === 'stack' ? (
          /* ── LAYER STACK VIEW ─────────────────────────────── */
          <div className="max-w-5xl mx-auto space-y-4">

            {/* 1. Presentation */}
            <Layer color="violet" title="Presentation Layer" subtitle="Frontend" icon={Icons.monitor}>
              <div className="flex gap-2 flex-wrap mb-3">
                <TechChip label="React.js" color="violet" />
                <TechChip label="Tailwind CSS" color="violet" />
                <TechChip label="Shadcn UI" color="violet" />
              </div>
              <Divider />
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 mt-3">
                {['Landing Page', 'Chat Interface', 'Ticket Dashboard', 'Admin Dashboard', 'Evaluation Dashboard'].map(p => (
                  <BulletItem key={p} color="violet">{p}</BulletItem>
                ))}
              </div>
            </Layer>

            <ConnectorArrow />

            {/* 2. API */}
            <Layer color="sky" title="API Layer" subtitle="Backend gateway" icon={Icons.api}>
              <div className="flex gap-2 flex-wrap mb-3">
                <TechChip label="FastAPI" color="sky" />
                <TechChip label="JWT Auth" color="sky" />
              </div>
              <Divider />
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mt-3">
                {['/chat', '/classify-intent', '/generate-reply', '/escalate', '/evaluate'].map(ep => (
                  <Endpoint key={ep} path={ep} />
                ))}
              </div>
            </Layer>

            <ConnectorArrow />

            {/* 3. Orchestration */}
            <Layer color="indigo" title="Agent Orchestration" subtitle="LangGraph workflow" icon={Icons.workflow}>
              <div className="flex gap-2 mb-3">
                <TechChip label="LangGraph" color="indigo" />
              </div>
              <Divider />
              <div className="mt-3 space-y-2">
                {[
                  ['Intent Detection',    'indigo'],
                  ['Retrieval',           'sky'],
                  ['Reply Generation',    'emerald'],
                  ['Escalation Decision', 'amber'],
                  ['Response',            'rose'],
                ].map(([label, color], i) => (
                  <div key={label}>
                    <WorkflowStep n={i + 1} label={label} color={color} />
                    {i < 4 && (
                      <div className="flex items-center ml-3.5 my-0.5">
                        <div className="w-px h-3 bg-figma-hairline" />
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Layer>

            <ConnectorArrow />

            {/* 4. AI Agents */}
            <Layer color="emerald" title="AI Agents" subtitle="5 specialized agents" icon={Icons.agents}>
              <div className="space-y-2">
                <AgentCard num={1} color="indigo"  title="Intent Classification Agent" input="Customer Query"      output="Intent + Confidence"          icon={Icons.tag}     />
                <AgentCard num={2} color="sky"     title="Retrieval Agent"             input="Customer Query"      output="Top Similar Historical Cases" icon={Icons.search}  />
                <AgentCard num={3} color="emerald" title="Response Generation Agent"   input="Query + Similar Cases" output="Draft Reply"                 icon={Icons.sparkle} />
                <AgentCard num={4} color="amber"   title="Escalation Agent"            input="Reply + Confidence"  output="Auto Resolve / Escalation"    icon={Icons.shield}  />
                <AgentCard num={5} color="rose"    title="Evaluation Agent"            input="Predictions"         output="Accuracy Metrics"             icon={Icons.chart}   />
              </div>
            </Layer>

            <ConnectorArrow />

            {/* 5. LLM */}
            <Layer color="amber" title="LLM Layer" subtitle="Foundation model" icon={Icons.llm}>
              <div className="flex gap-2 mb-3">
                <TechChip label="Gemini 2.5 Flash" color="amber" />
              </div>
              <Divider />
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 mt-3">
                {['Intent Classification', 'Reply Generation', 'Evaluation', 'Reasoning', 'Escalation Decisions'].map(u => (
                  <BulletItem key={u} color="amber">{u}</BulletItem>
                ))}
              </div>
            </Layer>

            <ConnectorArrow />

            {/* 6. RAG */}
            <Layer color="teal" title="RAG Layer" subtitle="Retrieval augmented generation" icon={Icons.rag}>
              <div className="space-y-3">
                <RAGRow color="teal"   icon={Icons.embed}  title="Embedding Model"   subtitle="Gemini Embeddings" />
                <Divider />
                <RAGRow color="indigo" icon={Icons.faiss}  title="Vector Search"     subtitle="FAISS" />
                <Divider />
                <RAGRow color="sky"    icon={Icons.search} title="Retrieval"          subtitle="Top K Similar Cases" />
                <Divider />
                <RAGRow color="emerald" icon={Icons.data}  title="Context Builder"   subtitle="Historical Resolution Context" />
              </div>
            </Layer>

            <ConnectorArrow />

            {/* 7. Data */}
            <Layer color="rose" title="Data Layer" subtitle="Datasets & logs" icon={Icons.data}>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  'Twitter Customer Support Dataset',
                  'Historical Conversations',
                  'Golden Dataset',
                  'Human Labels',
                  'Evaluation Results',
                  'Conversation Logs',
                ].map(d => (
                  <BulletItem key={d} color="rose">{d}</BulletItem>
                ))}
              </div>
            </Layer>

            <ConnectorArrow />

            {/* 8. Storage */}
            <Layer color="slate" title="Storage Layer" subtitle="Persistence" icon={Icons.storage}>
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded-lg border border-figma-hairline bg-white p-6">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-7 h-7 rounded-full bg-white text-emerald-500 flex items-center justify-center flex-shrink-0">
                      {Icons.mongo}
                    </div>
                    <span className="text-sm font-bold text-black">MongoDB</span>
                  </div>
                  <div className="space-y-1">
                    {['Conversations', 'Tickets', 'Users', 'Logs'].map(s => (
                      <BulletItem key={s} color="slate">{s}</BulletItem>
                    ))}
                  </div>
                </div>
                <div className="rounded-lg border border-figma-hairline bg-white p-6">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-7 h-7 rounded-lg bg-black text-white flex items-center justify-center flex-shrink-0">
                      {Icons.faiss}
                    </div>
                    <span className="text-sm font-bold text-black">FAISS</span>
                  </div>
                  <div className="space-y-1">
                    {['Embeddings', 'Vector Index'].map(s => (
                      <BulletItem key={s} color="slate">{s}</BulletItem>
                    ))}
                  </div>
                </div>
              </div>
            </Layer>

            {/* bottom spacer */}
            <div className="h-8" />
          </div>
        ) : (
          /* ── AGENT DETAIL VIEW ──────────────────────────────── */
          <div className="max-w-4xl mx-auto">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[
                { num: 1, color: 'indigo',  title: 'Intent Classification Agent', desc: 'Classifies the customer query into a known intent category using LLM reasoning. Returns the intent label and a confidence score used downstream for routing decisions.', input: 'Customer Query', output: 'Intent + Confidence', icon: Icons.tag },
                { num: 2, color: 'sky',     title: 'Retrieval Agent',              desc: 'Embeds the query using Gemini Embeddings and performs FAISS similarity search against the historical conversation knowledge base. Returns the top-K most relevant resolved cases.', input: 'Customer Query', output: 'Top Similar Historical Cases', icon: Icons.search },
                { num: 3, color: 'emerald', title: 'Response Generation Agent',    desc: 'Synthesises a contextually grounded reply by combining the original query with retrieved historical resolutions. Produces a draft response via Gemini 2.5 Flash.', input: 'Query + Similar Cases', output: 'Draft Reply', icon: Icons.sparkle },
                { num: 4, color: 'amber',   title: 'Escalation Agent',             desc: 'Evaluates the draft reply against confidence thresholds and risk heuristics. Routes low-confidence or high-risk responses to the human review queue; otherwise resolves automatically.', input: 'Reply + Confidence', output: 'Auto Resolve / Human Escalation', icon: Icons.shield },
                { num: 5, color: 'rose',    title: 'Evaluation Agent',             desc: 'Runs offline and online evaluation across the pipeline. Computes intent accuracy, reply quality, escalation precision, and human agreement score against the golden dataset.', input: 'Predictions', output: 'Accuracy Metrics', icon: Icons.chart },
              ].map(({ num, color, title, desc, input, output, icon }) => {
                const p = PALETTE[color]
                return (
                  <div key={num} className={`rounded-lg border ${p.shell} overflow-hidden flex flex-col`}>
                    <div className={`${p.header} px-4 py-3 flex items-center gap-2`}>
                      <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center text-white text-sm font-bold flex-shrink-0">
                        {num}
                      </div>
                      <span className="text-white text-sm font-semibold leading-tight">{title}</span>
                    </div>
                    <div className="p-4 flex-1 space-y-3">
                      <p className="text-sm text-black leading-relaxed">{desc}</p>
                      <div className="space-y-2">
                        <div className={`rounded-lg ${p.tag} px-3 py-2`}>
                          <div className="text-xs uppercase tracking-widest text-black font-semibold mb-0.5">Input</div>
                          <div className={`text-sm font-medium ${p.tagText}`}>{input}</div>
                        </div>
                        <div className="rounded-lg bg-figma-navy px-3 py-2">
                          <div className="text-xs uppercase tracking-widest text-black font-semibold mb-0.5">Output</div>
                          <div className="text-sm font-medium text-white">{output}</div>
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}

              {/* LLM card */}
              <div className="rounded-lg border-0 bg-figma-navy text-white overflow-hidden sm:col-span-2 lg:col-span-3">
                <div className="bg-figma-navy px-5 py-4 flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-white/20 flex items-center justify-center text-white flex-shrink-0">{Icons.llm}</div>
                  <span className="text-white text-sm font-semibold">Shared LLM — Gemini 2.5 Flash</span>
                </div>
                <div className="p-4 flex flex-wrap gap-2">
                  {['Intent Classification', 'Reply Generation', 'Evaluation', 'Reasoning', 'Escalation Decisions'].map(u => (
                    <span key={u} className="border-0 rounded-full bg-white px-3 py-1 text-sm font-semibold text-black">{u}</span>
                  ))}
                </div>
              </div>
            </div>
            <div className="h-8" />
          </div>
        )}
      </div>
    </div>
  )
}
