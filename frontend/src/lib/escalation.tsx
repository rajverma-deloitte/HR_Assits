import React, { createContext, useCallback, useContext, useReducer } from 'react'

export type EscalationStatus = 'ai_handling' | 'pending_human' | 'human_active' | 'resolved'
export type Sender = 'customer' | 'ai' | 'agent' | 'system'

export type ChatMessage = {
  id: string
  sender: Sender
  text: string
  time: string
}

export type EscalationCase = {
  id: string
  customerName: string
  customerInitials: string
  customerEmail?: string
  subject: string
  preview: string
  priority: 'urgent' | 'high' | 'medium'
  status: EscalationStatus
  escalationReason: string
  escalationCategory: string
  escalationSeverity: string
  assignedAgent: string | null
  messages: ChatMessage[]
  aiConfidence: number
  sentiment: string
  intent: string
  order: string
  value: string
  channel: string
  aiSummary: string
  sources: string[]
  waitSince: number | null
  turnCount: number
}

type Action =
  | { type: 'RESET_LIVE_CASE' }
  | { type: 'ADD_MESSAGE'; caseId: string; message: ChatMessage }
  | { type: 'ESCALATE'; caseId: string; reason: string; category: string; severity: string; aiSummary: string }
  | { type: 'TAKE_CASE'; caseId: string; agentName: string }
  | { type: 'RELEASE_TO_AI'; caseId: string }
  | { type: 'RESOLVE_CASE'; caseId: string }
  | { type: 'UPDATE_SIGNALS'; caseId: string; confidence: number; sentiment: string; intent: string; subject: string }

function nowStr() {
  return new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

function uid() { return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}` }

export const LIVE_CASE_ID = 'LIVE-001'

const seedCases: EscalationCase[] = [
  {
    id: 'TKT-8821',
    customerName: 'Maya Chen',
    customerInitials: 'MC',
    subject: 'Order not delivered after three weeks',
    preview: 'This is the third time I have asked.',
    priority: 'urgent',
    status: 'pending_human',
    escalationReason: 'Low delivery confidence, high-value order, and repeat contact detected.',
    escalationCategory: 'multiple_failures',
    escalationSeverity: 'high',
    assignedAgent: null,
    messages: [
      { id: 'seed-m1', sender: 'customer', text: 'My MacBook still has not arrived. The tracking has not changed in almost two weeks.', time: '10:18 AM' },
      { id: 'seed-m2', sender: 'ai', text: "I'm sorry about the delay, Maya. I found order #APP-48291 and can see the carrier scan has been stalled at the regional hub.", time: '10:18 AM' },
      { id: 'seed-m3', sender: 'customer', text: 'This is the third time I have asked. I need it for work and nobody can tell me when it will arrive.', time: '10:20 AM' },
      { id: 'seed-m4', sender: 'system', text: 'Escalated to a human specialist · high-value order and repeat contact', time: '10:20 AM' },
    ],
    aiConfidence: 64,
    sentiment: 'Frustrated',
    intent: 'Delivery Delay',
    order: '#APP-48291',
    value: '$1,249',
    channel: 'AI Chat',
    aiSummary: 'Customer ordered a MacBook Air on August 10. Carrier tracking has been stalled at the regional hub for 12 days. The AI confirmed the address and attempted carrier lookup, but could not guarantee a delivery date.',
    sources: ['Late delivery policy · v4.2', 'Carrier exception playbook', 'Order #APP-48291'],
    waitSince: Date.now() - 4 * 60 * 1000,
    turnCount: 3,
  },
  {
    id: 'TKT-8818',
    customerName: 'Noah Williams',
    customerInitials: 'NW',
    subject: 'Duplicate card charge',
    preview: 'I was charged twice for the same purchase.',
    priority: 'high',
    status: 'pending_human',
    escalationReason: 'Payment dispute requires human confirmation before discussing settlement timing.',
    escalationCategory: 'sensitive_topic',
    escalationSeverity: 'high',
    assignedAgent: null,
    messages: [
      { id: 'seed-n1', sender: 'customer', text: 'I was charged twice for my AirPods. Can you remove the second charge?', time: '10:11 AM' },
      { id: 'seed-n2', sender: 'ai', text: "I found two authorizations associated with your purchase. I'm transferring this to a payment specialist to verify them.", time: '10:12 AM' },
      { id: 'seed-n3', sender: 'system', text: 'Escalated to a human specialist · payment dispute', time: '10:12 AM' },
    ],
    aiConfidence: 71,
    sentiment: 'Concerned',
    intent: 'Payment Failure',
    order: '#APP-48172',
    value: '$219',
    channel: 'Web form',
    aiSummary: 'Two pending authorizations appear for the same order. One is expected to expire automatically, but the customer wants confirmation before the statement closes.',
    sources: ['Duplicate authorization guide', 'Payment policy · v3.8', 'Order #APP-48172'],
    waitSince: Date.now() - 12 * 60 * 1000,
    turnCount: 2,
  },
  {
    id: 'TKT-8814',
    customerName: 'Elena Garcia',
    customerInitials: 'EG',
    subject: 'Cannot access account after reset',
    preview: 'The verification code never arrives.',
    priority: 'medium',
    status: 'pending_human',
    escalationReason: 'Identity verification required before changing account recovery settings.',
    escalationCategory: 'sensitive_topic',
    escalationSeverity: 'critical',
    assignedAgent: null,
    messages: [
      { id: 'seed-e1', sender: 'customer', text: 'I reset my password, but the verification code is not reaching my phone.', time: '10:04 AM' },
      { id: 'seed-e2', sender: 'system', text: 'Escalated to a human specialist · identity verification required', time: '10:05 AM' },
    ],
    aiConfidence: 59,
    sentiment: 'Neutral',
    intent: 'Account Access',
    order: 'No order',
    value: '—',
    channel: 'Email',
    aiSummary: 'Customer completed password reset but does not receive the two-factor verification code. Recovery email is confirmed and no suspicious login activity is visible.',
    sources: ['Account recovery guide', 'Identity verification checklist'],
    waitSince: Date.now() - 18 * 60 * 1000,
    turnCount: 1,
  },
]

const liveCase: EscalationCase = {
  id: LIVE_CASE_ID,
  customerName: 'John Doe',
  customerInitials: 'JD',
  subject: 'Customer support session',
  preview: 'Active live session',
  priority: 'medium',
  status: 'ai_handling',
  escalationReason: '',
  escalationCategory: '',
  escalationSeverity: '',
  assignedAgent: null,
  messages: [
    {
      id: 'seed-live-0',
      sender: 'ai',
      text: "Hi John! I'm SupportMind, your AI support assistant. I can help you with orders, returns, account issues, payments, and more.\n\nWhat can I help you with today?",
      time: nowStr(),
    },
  ],
  aiConfidence: 90,
  sentiment: 'Neutral',
  intent: 'General',
  order: 'No order',
  value: '—',
  channel: 'AI Chat',
  aiSummary: '',
  sources: [],
  waitSince: null,
  turnCount: 0,
}

function createLiveCase(customer: { name: string; email: string }): EscalationCase {
  const name = customer.name.trim() || 'Customer'
  return {
    ...liveCase,
    customerName: name,
    customerEmail: customer.email,
    customerInitials: name.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase(),
    messages: [{
      id: uid(), sender: 'ai', time: nowStr(),
      text: `Hi ${name.split(/\s+/)[0]}! I'm SupportMind, your AI support assistant. I can help you with orders, returns, account issues, payments, and more.\n\nWhat can I help you with today?`,
    }],
  }
}

function reducer(state: { cases: EscalationCase[] }, action: Action): { cases: EscalationCase[] } {
  switch (action.type) {
    case 'RESET_LIVE_CASE':
      return {
        cases: state.cases.map(c => c.id !== LIVE_CASE_ID ? c : createLiveCase({
          name: c.customerName, email: c.customerEmail ?? 'john@example.com',
        })),
      }

    case 'ADD_MESSAGE':
      return {
        cases: state.cases.map(c =>
          c.id !== action.caseId ? c : {
            ...c,
            messages: [...c.messages, action.message],
            preview: action.message.sender === 'customer' ? action.message.text.slice(0, 80) : c.preview,
            turnCount: action.message.sender === 'customer' ? c.turnCount + 1 : c.turnCount,
          }
        ),
      }

    case 'ESCALATE':
      return {
        cases: state.cases.map(c =>
          c.id !== action.caseId ? c : {
            ...c,
            status: 'pending_human',
            escalationReason: action.reason,
            escalationCategory: action.category,
            escalationSeverity: action.severity,
            aiSummary: action.aiSummary,
            waitSince: Date.now(),
            messages: [
              ...c.messages,
              { id: uid(), sender: 'system', text: `Escalated to a human specialist · ${action.reason.toLowerCase()}`, time: nowStr() },
            ],
          }
        ),
      }

    case 'TAKE_CASE':
      return {
        cases: state.cases.map(c =>
          c.id !== action.caseId ? c : {
            ...c,
            status: 'human_active',
            assignedAgent: action.agentName,
            messages: [
              ...c.messages,
              { id: uid(), sender: 'system', text: `${action.agentName} joined the conversation`, time: nowStr() },
            ],
          }
        ),
      }

    case 'RELEASE_TO_AI':
      return {
        cases: state.cases.map(c =>
          c.id !== action.caseId ? c : {
            ...c,
            status: 'ai_handling',
            assignedAgent: null,
            waitSince: null,
            messages: [
              ...c.messages,
              { id: uid(), sender: 'system', text: 'Conversation returned to AI assistant', time: nowStr() },
            ],
          }
        ),
      }

    case 'RESOLVE_CASE':
      return {
        cases: state.cases.map(c =>
          c.id !== action.caseId ? c : {
            ...c,
            status: 'resolved',
            messages: [
              ...c.messages,
              { id: uid(), sender: 'system', text: 'Case resolved', time: nowStr() },
            ],
          }
        ),
      }

    case 'UPDATE_SIGNALS':
      return {
        cases: state.cases.map(c =>
          c.id !== action.caseId ? c : {
            ...c,
            aiConfidence: action.confidence,
            sentiment: action.sentiment,
            intent: action.intent,
            subject: action.subject !== 'Customer support session' ? action.subject : c.subject,
          }
        ),
      }

    default:
      return state
  }
}

type ContextValue = {
  cases: EscalationCase[]
  dispatch: React.Dispatch<Action>
  getCase: (id: string) => EscalationCase | undefined
  liveCase: EscalationCase
  queueCases: EscalationCase[]
}

const EscalationContext = createContext<ContextValue | null>(null)

export function EscalationProvider({ children, customer = { name: 'John Doe', email: 'john@example.com' } }: {
  children: React.ReactNode
  customer?: { name: string; email: string }
}) {
  const [state, dispatch] = useReducer(reducer, customer, identity => ({ cases: [...seedCases, createLiveCase(identity)] }))

  const getCase = useCallback((id: string) => state.cases.find(c => c.id === id), [state.cases])
  const live = state.cases.find(c => c.id === LIVE_CASE_ID)!
  const queueCases = state.cases.filter(c => c.id !== LIVE_CASE_ID || c.status !== 'ai_handling')

  return (
    <EscalationContext.Provider value={{ cases: state.cases, dispatch, getCase, liveCase: live, queueCases }}>
      {children}
    </EscalationContext.Provider>
  )
}

export function useEscalation() {
  const ctx = useContext(EscalationContext)
  if (!ctx) throw new Error('useEscalation must be used within EscalationProvider')
  return ctx
}

// Returns escalation trigger info if rules fire, null otherwise
export function checkEscalationRules(
  text: string,
  turnCount: number,
  confidence: number,
): { reason: string; trigger: 'manual' | 'auto' } | null {
  const humanRequest =
    /speak to (a )?(human|person|agent|representative)|talk to (a )?(human|person|agent)|connect me (to|with)? ?(a )?(human|person|agent|support)|i want (a |to talk to a )?(human|person|agent|real person)|real person|want human|need a human/i
  if (humanRequest.test(text)) {
    return { reason: 'Customer requested human support', trigger: 'manual' }
  }

  const frustration =
    /this is ridiculous|unacceptable|so angry|very angry|so frustrated|very frustrated|terrible service|worst (service|support|experience)|completely useless|still not (resolved|fixed|working|here)|nobody (can|is) help/i
  if (frustration.test(text) && turnCount >= 2) {
    return { reason: 'High frustration detected after multiple turns', trigger: 'auto' }
  }

  const sensitive =
    /cancel (my )?account|close (my )?account|legal action|lawyer|sue (you|the company)|fraud|unauthorized (charge|transaction)|data breach/i
  if (sensitive.test(text)) {
    return { reason: 'Sensitive topic requiring human judgment', trigger: 'auto' }
  }

  if (turnCount >= 4 && confidence < 70) {
    return { reason: 'Issue unresolved after multiple AI attempts', trigger: 'auto' }
  }

  return null
}

// Derive signal updates from a customer message
export function deriveSignals(text: string, currentConfidence: number): { confidence: number; sentiment: string; intent: string; subject: string } {
  const lower = text.toLowerCase()

  let intent = 'General'
  let subject = 'Customer support session'
  if (/order|deliver|shipping|track|package|arrived|late/.test(lower)) { intent = 'Delivery'; subject = 'Order or delivery inquiry' }
  else if (/return|refund|exchange/.test(lower)) { intent = 'Returns'; subject = 'Return or refund request' }
  else if (/payment|charge|bill|invoice|card|charged twice/.test(lower)) { intent = 'Payments'; subject = 'Payment or billing issue' }
  else if (/account|password|login|sign in|access|locked/.test(lower)) { intent = 'Account'; subject = 'Account access issue' }
  else if (/subscription|cancel subscription|plan/.test(lower)) { intent = 'Subscriptions'; subject = 'Subscription inquiry' }
  else if (/device|product|setup|repair|warranty/.test(lower)) { intent = 'Products'; subject = 'Product or device issue' }

  const frustrationWords = /ridiculous|angry|frustrated|terrible|worst|useless|again|still|nobody|third time/i
  const confidentWords = /order number|#[a-z]{2,}-\d{3,}|my email|i have the|here it is/i

  let confidence = currentConfidence
  if (frustrationWords.test(text)) confidence = Math.max(40, confidence - 12)
  if (confidentWords.test(text)) confidence = Math.min(95, confidence + 8)

  const sentiment = confidence < 55
    ? 'Frustrated'
    : confidence < 70
    ? 'Concerned'
    : 'Neutral'

  return { confidence, sentiment, intent, subject }
}

export function formatWaitTime(waitSince: number | null): string {
  if (!waitSince) return '—'
  const elapsed = Math.floor((Date.now() - waitSince) / 1000)
  const m = Math.floor(elapsed / 60)
  const s = elapsed % 60
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
}
