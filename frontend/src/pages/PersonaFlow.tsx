import React, { useState } from 'react'
import { Badge, Button, Card, Tabs } from '../components/ui'

type PersonaId = 'customer' | 'agent' | 'ops'

const icons = {
  users: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.36-1.86M17 20H7m10 0v-2c0-.66-.13-1.28-.36-1.86M7 20H2v-2a3 3 0 015.36-1.86M7 20v-2c0-.66.13-1.28.36-1.86m0 0a5 5 0 019.28 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>,
  user: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>,
  headset: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 10a6 6 0 00-12 0v5a2 2 0 002 2h1v-6H6m12 0h-3v6h1a2 2 0 002-2v-5zm0 7a4 4 0 01-4 4h-2" /></svg>,
  chart: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-6m4 6V7m4 10v-3M5 21h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg>,
  screen: <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" /></svg>,
  arrow: <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" /></svg>,
  check: <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg>,
  map: <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 18l-6 3V6l6-3m0 15l6 3m-6-3V3m6 18l6-3V3l-6 3m0 15V6m0 0L9 3" /></svg>,
  branch: <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 3v12a4 4 0 004 4h8m0 0l-3-3m3 3l-3 3M6 8h8m0 0l-3-3m3 3l-3 3" /></svg>,
}

const personas = [
  {
    id: 'customer' as PersonaId,
    name: 'Maya Chen',
    role: 'Customer seeking fast support',
    initials: 'MC',
    color: 'indigo',
    quote: 'I want a clear answer now, without repeating my story.',
    context: 'Mobile-first shopper with an overdue order and limited time. She starts in self-service and expects the system to remember context.',
    goals: ['Resolve issues in one session', 'See transparent ticket status', 'Reach a person when the issue is risky'],
    pains: ['Repeating order details', 'Unclear bot limitations', 'Long handoff wait times'],
    success: ['Answer in under 30 seconds', 'No repeated information', 'Confirmation and next step'],
    entry: 'Support home, search, order page',
  },
  {
    id: 'agent' as PersonaId,
    name: 'Jordan Lee',
    role: 'Human support specialist',
    initials: 'JL',
    color: 'emerald',
    quote: 'Give me the full context and a safe draft so I can act quickly.',
    context: 'Handles complex, sensitive, and low-confidence cases. Reviews AI reasoning before approving or rewriting a response.',
    goals: ['Prioritize the highest-risk cases', 'Understand why AI escalated', 'Resolve without switching tools'],
    pains: ['Incomplete handoff summaries', 'No confidence rationale', 'Manual policy lookup'],
    success: ['Complete customer context', 'Useful grounded draft', 'One-click approve or edit'],
    entry: 'Escalation center, review queue',
  },
  {
    id: 'ops' as PersonaId,
    name: 'Priya Shah',
    role: 'AI operations lead',
    initials: 'PS',
    color: 'violet',
    quote: 'I need to know where the system fails and improve it safely.',
    context: 'Owns quality, model evaluation, datasets, and escalation policy across the support operation.',
    goals: ['Track quality and risk trends', 'Diagnose failures by intent', 'Ship measurable improvements'],
    pains: ['Metrics without root causes', 'Unlabeled edge cases', 'Slow evaluation cycles'],
    success: ['Reliable quality signals', 'Traceable model decisions', 'Growing golden dataset'],
    entry: 'Dashboard, evaluation, failure analysis',
  },
]

const journey = [
  { phase: 'Discover', screen: 'Support Home', action: 'Searches “Where is my order?” or chooses Orders & Delivery.', system: 'Suggests relevant help topics and recognizes the likely intent.', feeling: 'Needs help', tone: 'bg-black' },
  { phase: 'Describe', screen: 'AI Chat', action: 'Explains the issue and shares the order reference.', system: 'Classifies intent, verifies identity, and extracts order context.', feeling: 'Hopeful', tone: 'bg-black' },
  { phase: 'Resolve', screen: 'AI Chat', action: 'Reviews the answer and proposed next action.', system: 'Retrieves similar cases, grounds a reply, and scores confidence.', feeling: 'Reassured', tone: 'bg-black' },
  { phase: 'Handoff', screen: 'Chat + Review Queue', action: 'Continues the same conversation if human help is needed.', system: 'Creates a summary, preserves context, and routes by urgency.', feeling: 'Supported', tone: 'bg-black' },
  { phase: 'Complete', screen: 'Ticket Detail', action: 'Confirms resolution and tracks any follow-up.', system: 'Updates status, sends confirmation, and logs the outcome.', feeling: 'Confident', tone: 'bg-black' },
  { phase: 'Learn', screen: 'Admin Analytics', action: 'Optionally rates the experience.', system: 'Evaluates quality and adds reviewed cases to learning data.', feeling: 'Heard', tone: 'bg-black' },
]

const customerScreens = [
  { title: 'Support Home', detail: 'Search, support topics, recent ticket', kind: 'Entry' },
  { title: 'AI Chat', detail: 'Issue capture, answers, status updates', kind: 'Core' },
  { title: 'Human Handoff', detail: 'Queue state and preserved context', kind: 'Decision' },
  { title: 'Resolution', detail: 'Outcome, next steps, satisfaction', kind: 'Success' },
  { title: 'My Tickets', detail: 'History, progress, reopen ticket', kind: 'Return' },
]

const adminScreens = [
  { title: 'Dashboard', detail: 'Volume, quality, risk and trends', kind: 'Entry' },
  { title: 'Conversations', detail: 'Inspect transcript and agent trace', kind: 'Investigate' },
  { title: 'Escalation Center', detail: 'Triage by urgency and confidence', kind: 'Queue' },
  { title: 'Agent Workspace', detail: 'Resolve the live customer case', kind: 'Action' },
  { title: 'Human Review', detail: 'Annotate outcomes for AI quality', kind: 'Review' },
  { title: 'Evaluation', detail: 'Run tests against golden data', kind: 'Measure' },
  { title: 'Failure Analysis', detail: 'Find patterns and root causes', kind: 'Improve' },
]

const colorMap: Record<string, { avatar: string; soft: string; text: string }> = {
  indigo: { avatar: 'bg-black', soft: 'bg-figma-lilac border-transparent', text: 'text-black' },
  emerald: { avatar: 'bg-black', soft: 'bg-figma-mint border-transparent', text: 'text-black' },
  violet: { avatar: 'bg-black', soft: 'bg-figma-pink border-transparent', text: 'text-black' },
}

function SectionTitle({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return (
    <div>
      <div className="editorial-eyebrow">{eyebrow}</div>
      <div className="text-3xl font-light tracking-tight text-black mt-3">{title}</div>
      <div className="text-base font-light text-black mt-2 max-w-2xl leading-relaxed">{description}</div>
    </div>
  )
}

function PersonaView() {
  const [selected, setSelected] = useState<PersonaId>('customer')
  const persona = personas.find(item => item.id === selected) ?? personas[0]
  const colors = colorMap[persona.color]

  return (
    <div className="space-y-6">
      <SectionTitle eyebrow="Primary users" title="Three people, one connected service" description="The experience serves customers at the moment of need, specialists handling exceptions, and operators improving the system." />
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {personas.map(item => {
          const palette = colorMap[item.color]
          const active = item.id === selected
          return (
            <Card key={item.id} onClick={() => setSelected(item.id)} className={`p-4 ${active ? `${palette.soft} ring-2 ring-black/20` : ''}`}>
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-full ${palette.avatar} text-white flex items-center justify-center text-sm font-bold`}>{item.initials}</div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-black">{item.name}</div>
                  <div className="text-sm text-black truncate">{item.role}</div>
                </div>
                {active && <div className={`ml-auto ${palette.text}`}>{icons.check}</div>}
              </div>
            </Card>
          )
        })}
      </div>

      <Card className="overflow-hidden">
        <div className={`p-5 border-b ${colors.soft}`}>
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className={`w-14 h-14 rounded-full ${colors.avatar} text-white flex items-center justify-center text-base font-bold`}>{persona.initials}</div>
            <div className="flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <div className="text-xl font-semibold text-black">{persona.name}</div>
                <Badge variant={persona.id === 'customer' ? 'info' : persona.id === 'agent' ? 'success' : 'purple'}>{persona.role}</Badge>
              </div>
              <div className={`text-sm font-medium ${colors.text} mt-1`}>“{persona.quote}”</div>
            </div>
            <div className="sm:text-right">
              <div className="text-xs uppercase tracking-wider text-black">Primary entry</div>
              <div className="text-sm font-medium text-black mt-1">{persona.entry}</div>
            </div>
          </div>
        </div>
        <div className="p-5">
          <div className="text-sm text-black leading-relaxed mb-5">{persona.context}</div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              { label: 'Goals', items: persona.goals, color: 'bg-black' },
              { label: 'Pain points', items: persona.pains, color: 'bg-black' },
              { label: 'Success looks like', items: persona.success, color: 'bg-emerald-500' },
            ].map(group => (
              <div key={group.label}>
                <div className="text-xl font-bold text-black mb-3">{group.label}</div>
                <div className="space-y-2.5">
                  {group.items.map(item => (
                    <div key={item} className="flex items-start gap-2">
                      <div className={`w-1.5 h-1.5 rounded-full ${group.color} mt-1.5 shrink-0`} />
                      <div className="text-sm text-black leading-relaxed">{item}</div>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </Card>
    </div>
  )
}

function JourneyView() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <SectionTitle eyebrow="End-to-end journey" title="From question to continuous improvement" description="A service blueprint showing what the customer does, what they see, and how the multi-agent system responds at every phase." />
        <div className="flex gap-2">
          <Badge variant="info">Happy path</Badge>
          <Badge variant="warning">Human fallback</Badge>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <div className="min-w-5xl">
            <div className="grid grid-cols-[120px_repeat(6,minmax(130px,1fr))] bg-figma-soft border-b border-figma-hairline">
              <div className="p-4 text-xs uppercase tracking-wider font-semibold text-black">Journey phase</div>
              {journey.map((step, index) => (
                <div key={step.phase} className="p-4 border-l border-figma-hairline">
                  <div className="flex items-center gap-2">
                    <div className={`w-6 h-6 rounded-full ${step.tone} text-white flex items-center justify-center text-sm font-bold`}>{index + 1}</div>
                    <div className="text-sm font-semibold text-black">{step.phase}</div>
                  </div>
                </div>
              ))}
            </div>
            {[
              { label: 'Screen', key: 'screen', accent: 'text-black' },
              { label: 'User action', key: 'action', accent: 'text-black' },
              { label: 'System response', key: 'system', accent: 'text-black' },
              { label: 'Experience', key: 'feeling', accent: 'text-black' },
            ].map((row, rowIndex) => (
              <div key={row.key} className={`grid grid-cols-[120px_repeat(6,minmax(130px,1fr))] ${rowIndex < 3 ? 'border-b border-figma-hairline-soft' : ''}`}>
                <div className="p-4 text-xs uppercase tracking-wider font-semibold text-black bg-figma-soft">{row.label}</div>
                {journey.map(step => (
                  <div key={step.phase} className="p-4 border-l border-figma-hairline-soft">
                    <div className={`text-sm leading-relaxed ${row.accent} ${row.key === 'screen' || row.key === 'feeling' ? 'font-semibold' : ''}`}>
                      {step[row.key as keyof typeof step]}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Card className="p-6">
          <Badge variant="success">Auto-resolve</Badge>
          <div className="text-sm font-semibold text-black mt-3">High confidence + low risk</div>
          <div className="text-sm text-black mt-2 leading-relaxed">AI sends a grounded answer, performs an approved action, confirms the outcome, and closes the interaction.</div>
        </Card>
        <Card className="p-6">
          <Badge variant="warning">Human review</Badge>
          <div className="text-sm font-semibold text-black mt-3">Low confidence or policy risk</div>
          <div className="text-sm text-black mt-2 leading-relaxed">The specialist receives the transcript, customer context, retrieved evidence, draft response, and escalation rationale.</div>
        </Card>
        <Card className="p-6">
          <Badge variant="purple">Learning loop</Badge>
          <div className="text-sm font-semibold text-black mt-3">Every outcome becomes a signal</div>
          <div className="text-sm text-black mt-2 leading-relaxed">Ratings, agent edits, and failure labels feed evaluation and improve prompts, policies, retrieval, and datasets.</div>
        </Card>
      </div>
    </div>
  )
}

function ScreenNode({ title, detail, kind, index, isLast }: { title: string; detail: string; kind: string; index: number; isLast: boolean }) {
  return (
    <div className="flex items-center min-w-0">
      <Card className="p-6 w-full min-w-44">
        <div className="flex items-start gap-3">
          <div className="w-8 h-8 rounded-lg bg-figma-lilac text-black flex items-center justify-center shrink-0">{icons.screen}</div>
          <div className="min-w-0">
            <div className="text-xs font-mono text-black">{String(index + 1).padStart(2, '0')} · {kind}</div>
            <div className="text-sm font-semibold text-black mt-0.5">{title}</div>
            <div className="text-sm text-black mt-1 leading-relaxed">{detail}</div>
          </div>
        </div>
      </Card>
      {!isLast && <div className="text-black px-2 shrink-0">{icons.arrow}</div>}
    </div>
  )
}

function ScreenFlowView() {
  return (
    <div className="space-y-7">
      <SectionTitle eyebrow="Information architecture" title="Screen-by-screen product flow" description="The customer and operations experiences stay connected through one conversation record, one escalation state, and one measurable outcome." />

      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-black text-white flex items-center justify-center">{icons.user}</div>
          <div>
            <div className="text-sm font-semibold text-black">Customer portal</div>
            <div className="text-sm text-black">Find help, resolve, or track progress</div>
          </div>
        </div>
        <div className="overflow-x-auto pb-2">
          <div className="flex items-stretch min-w-max">
            {customerScreens.map((screen, index) => <ScreenNode key={screen.title} {...screen} index={index} isLast={index === customerScreens.length - 1} />)}
          </div>
        </div>
        <Card className="p-6 bg-figma-cream border-figma-hairline">
          <div className="flex items-center gap-3">
            <Badge variant="warning">Decision point</Badge>
            <div className="text-sm text-black">If confidence is low, sentiment is negative, or policy risk is high, the conversation moves into the human review queue without losing context.</div>
          </div>
        </Card>
      </div>

      <div className="border-t border-dashed border-figma-hairline" />

      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-black text-white flex items-center justify-center">{icons.headset}</div>
          <div>
            <div className="text-sm font-semibold text-black">Admin and agent portal</div>
            <div className="text-sm text-black">Operate, review, measure, and improve</div>
          </div>
        </div>
        <div className="overflow-x-auto pb-2">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 min-w-3xl">
            {adminScreens.map((screen, index) => (
              <Card key={screen.title} className="p-4">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-figma-mint text-black flex items-center justify-center shrink-0">{index + 1}</div>
                  <div>
                    <div className="text-xs uppercase tracking-wider font-semibold text-black">{screen.kind}</div>
                    <div className="text-sm font-semibold text-black">{screen.title}</div>
                    <div className="text-sm text-black mt-1">{screen.detail}</div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </div>
      </div>

      <Card className="p-6 bg-black border-white/20">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
          {[
            ['Shared object', 'Conversation + ticket'],
            ['Routing signal', 'Confidence + risk'],
            ['Human signal', 'Approve, edit, reject'],
            ['Learning output', 'Evaluated golden case'],
          ].map(([label, value], index) => (
            <div key={label} className={index ? 'md:border-l md:border-white/20 md:pl-5' : ''}>
              <div className="text-xs uppercase tracking-wider text-black">{label}</div>
              <div className="text-sm font-medium text-white mt-1">{value}</div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  )
}

const siteMapBranches = [
  {
    title: 'Customer Portal',
    description: 'Self-service support experience',
    color: 'indigo',
    icon: icons.user,
    groups: [
      {
        label: 'Help & discovery',
        pages: [
          { name: 'Support Home', detail: 'Search, topics, recent ticket', badge: 'Start' },
          { name: 'Order Status', detail: 'Track delivery and order state' },
        ],
      },
      {
        label: 'Assisted support',
        pages: [
          { name: 'Chat with AI', detail: 'Conversation and AI resolution', badge: 'Primary' },
          { name: 'Human Handoff', detail: 'Escalated support state', conditional: true },
        ],
      },
      {
        label: 'Account activity',
        pages: [
          { name: 'My Tickets', detail: 'Open and resolved requests' },
          { name: 'Ticket Detail', detail: 'Status, timeline, and follow-up', conditional: true },
        ],
      },
    ],
  },
  {
    title: 'Admin Portal',
    description: 'Operations, quality, and governance',
    color: 'emerald',
    icon: icons.chart,
    groups: [
      {
        label: 'Monitor & operate',
        pages: [
          { name: 'Dashboard', detail: 'Performance overview', badge: 'Start' },
          { name: 'Conversations', detail: 'Transcripts and agent traces' },
          { name: 'Intent Classification', detail: 'Intent labels and confidence' },
          { name: 'Reply Generation', detail: 'Draft response studio' },
        ],
      },
      {
        label: 'Escalate & review',
        pages: [
          { name: 'Escalation Center', detail: 'Risk-prioritized queue' },
          { name: 'Agent Workspace', detail: 'Resolve live customer cases' },
          { name: 'Human Review', detail: 'Quality annotation and calibration' },
        ],
      },
      {
        label: 'Evaluate & improve',
        pages: [
          { name: 'Evaluation', detail: 'Quality tests and scores' },
          { name: 'Golden Dataset', detail: 'Verified reference cases' },
          { name: 'Failure Analysis', detail: 'Errors and root causes' },
        ],
      },
      {
        label: 'Platform reference',
        pages: [
          { name: 'System Diagram', detail: 'Architecture and agents' },
          { name: 'Personas & Flows', detail: 'Users, journeys, and sitemap', badge: 'You are here' },
          { name: 'Settings', detail: 'Models, thresholds, and access' },
        ],
      },
    ],
  },
  {
    title: 'Human Support Workspace',
    description: 'Role-restricted case resolution experience',
    color: 'violet',
    icon: icons.headset,
    groups: [
      {
        label: 'Start & queue',
        pages: [
          { name: 'Agent Workspace', detail: 'Specialist home and availability', badge: 'Start' },
          { name: 'My Queue', detail: 'Assigned cases ordered by SLA' },
          { name: 'Claim Next Case', detail: 'Accept the next open escalation' },
        ],
      },
      {
        label: 'Investigate',
        pages: [
          { name: 'Live Conversation', detail: 'Full customer and AI transcript', badge: 'Primary' },
          { name: 'Customer Context', detail: 'Identity, account, order, and history' },
          { name: 'AI Handoff Context', detail: 'Summary, escalation reason, and sources' },
        ],
      },
      {
        label: 'Resolve',
        pages: [
          { name: 'Human Reply Composer', detail: 'Write, improve, and send a response' },
          { name: 'Internal Notes', detail: 'Private specialist collaboration' },
          { name: 'Reassign Case', detail: 'Route to another specialist team', conditional: true },
          { name: 'Resolve Case', detail: 'Choose outcome and close the request' },
        ],
      },
      {
        label: 'Case outcomes',
        pages: [
          { name: 'Waiting for Customer', detail: 'Reply sent and response pending' },
          { name: 'Resolved', detail: 'Customer outcome confirmed' },
          { name: 'Quality Review Handoff', detail: 'Send outcome to evaluation and learning' },
        ],
      },
    ],
  },
]

function SitemapPage({ name, detail, badge, conditional }: { name: string; detail: string; badge?: string; conditional?: boolean }) {
  return (
    <div className={`rounded-lg border p-3 ${badge === 'You are here' ? 'border-black bg-figma-lilac' : 'border-figma-hairline bg-white'}`}>
      <div className="flex items-start gap-2">
        <div className="text-black mt-0.5 shrink-0">{icons.branch}</div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="text-sm font-semibold text-black">{name}</div>
            {badge && <Badge variant={badge === 'You are here' ? 'info' : 'outline'} size="sm">{badge}</Badge>}
            {conditional && <Badge variant="warning" size="sm">Conditional</Badge>}
          </div>
          <div className="text-sm text-black mt-1">{detail}</div>
        </div>
      </div>
    </div>
  )
}

function SiteMapView() {
  return (
    <div className="space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <SectionTitle eyebrow="Product structure" title="SupportMind product sitemap" description="A complete view of customer-facing pages, admin tools, and the routes connecting support delivery to continuous improvement." />
        <div className="flex items-center gap-2">
          <Badge variant="outline">3 product surfaces</Badge>
          <Badge variant="warning">3 conditional states</Badge>
        </div>
      </div>

      <div className="flex flex-col items-center">
        <Card className="p-6 w-full max-w-md border-black">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-black text-white flex items-center justify-center">{icons.map}</div>
            <div>
              <div className="text-sm font-semibold text-black">SupportMind AI</div>
              <div className="text-lg font-light text-black mt-3">Product root · portal switcher</div>
            </div>
            <Badge variant="success" size="sm">Live</Badge>
          </div>
        </Card>
        <div className="h-8 w-px bg-figma-hairline" />
        <div className="w-1/2 border-t border-figma-hairline" />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {siteMapBranches.map(branch => {
          const isCustomer = branch.color === 'indigo'
          const isHumanSupport = branch.color === 'violet'
          return (
            <div key={branch.title} className={`relative ${isHumanSupport ? 'xl:col-span-2' : ''}`}>
              <div className="hidden xl:block absolute left-1/2 -top-7 h-7 w-px bg-figma-hairline" />
              <Card className="overflow-hidden h-full">
                <div className={`p-4 border-b flex items-center gap-3 ${
                  isCustomer
                    ? 'bg-figma-lilac border-figma-hairline'
                    : isHumanSupport
                      ? 'bg-figma-lilac border-figma-hairline'
                      : 'bg-figma-mint border-figma-hairline'
                }`}>
                  <div className={`w-9 h-9 rounded-full text-white flex items-center justify-center ${
                    isCustomer ? 'bg-black' : isHumanSupport ? 'bg-black' : 'bg-black'
                  }`}>{branch.icon}</div>
                  <div>
                    <div className="text-sm font-semibold text-black">{branch.title}</div>
                    <div className="text-lg font-light text-black mt-3">{branch.description}</div>
                  </div>
                  <Badge variant={isCustomer ? 'info' : isHumanSupport ? 'purple' : 'success'} size="sm">
                    {branch.groups.reduce((total, group) => total + group.pages.length, 0)} {isHumanSupport ? 'steps' : 'pages'}
                  </Badge>
                  {isHumanSupport && <Badge variant="outline" size="sm">Human Support only</Badge>}
                </div>

                <div className={`p-4 grid grid-cols-1 md:grid-cols-2 gap-4 ${isHumanSupport ? 'xl:grid-cols-4' : ''}`}>
                  {branch.groups.map(group => (
                    <div key={group.label} className="rounded-lg bg-figma-soft border border-figma-hairline-soft p-3">
                      <div className="flex items-center gap-2 mb-3">
                        <div className={`w-1.5 h-1.5 rounded-full ${
                          isCustomer ? 'bg-black' : isHumanSupport ? 'bg-black' : 'bg-emerald-500'
                        }`} />
                        <div className="text-xs font-semibold uppercase tracking-wider text-black">{group.label}</div>
                      </div>
                      <div className="space-y-2">
                        {group.pages.map(page => <SitemapPage key={page.name} {...page} />)}
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          )
        })}
      </div>

      <Card className="p-6 bg-black border-white/20">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <div>
            <div className="text-xs uppercase tracking-wider text-black">Global navigation</div>
            <div className="text-sm font-medium text-white mt-1">Customer ↔ Admin portal switcher</div>
          </div>
          <div className="md:border-l md:border-white/20 md:pl-5">
            <div className="text-xs uppercase tracking-wider text-black">Shared state</div>
            <div className="text-sm font-medium text-white mt-1">User, conversation, ticket, order</div>
          </div>
          <div className="md:border-l md:border-white/20 md:pl-5">
            <div className="text-xs uppercase tracking-wider text-black">System feedback loop</div>
            <div className="text-sm font-medium text-white mt-1">Resolution → Review → Evaluation → Dataset</div>
          </div>
        </div>
      </Card>
    </div>
  )
}

export default function PersonaFlow() {
  const [tab, setTab] = useState('personas')

  return (
    <div className="min-h-full bg-white">
      <div className="bg-white">
        <div className="max-w-7xl mx-auto px-6 py-12 lg:px-12 lg:py-16">
          <div className="editorial-section bg-figma-pink flex flex-col md:flex-row md:items-end justify-between gap-8 mb-12">
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 rounded-full bg-black text-white flex items-center justify-center">{icons.users}</div>
              <div>
                <div className="editorial-eyebrow mb-3">Experience architecture</div>
                <div className="editorial-page-title text-black">Personas & Experience Flow</div>
                <div className="text-base font-light text-black mt-2">Who the platform serves, how support moves, and where every screen fits.</div>
              </div>
            </div>
            <Button variant="outline" size="sm" icon={icons.chart} onClick={() => setTab('journey')}>View service blueprint</Button>
          </div>
          <Tabs
            active={tab}
            onChange={setTab}
            tabs={[
              { id: 'personas', label: 'Personas' },
              { id: 'journey', label: 'User Journey' },
              { id: 'screens', label: 'Screen Flow' },
              { id: 'sitemap', label: 'Site Map' },
            ]}
          />
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 py-16 lg:px-12 lg:py-24">
        {tab === 'personas' && <PersonaView />}
        {tab === 'journey' && <JourneyView />}
        {tab === 'screens' && <ScreenFlowView />}
        {tab === 'sitemap' && <SiteMapView />}
      </div>
    </div>
  )
}
