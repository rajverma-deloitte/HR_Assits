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
    subject: 'Payroll deduction question',
    preview: 'I need help understanding a recent deduction.',
    priority: 'urgent',
    status: 'pending_human',
    escalationReason: 'A personal payroll matter needs confidential HR review.',
    escalationCategory: 'hr_sensitive',
    escalationSeverity: 'high',
    assignedAgent: null,
    messages: [
      { id: 'seed-m1', sender: 'customer', text: 'I do not understand a deduction on my latest payslip.', time: '10:18 AM' },
      { id: 'seed-m2', sender: 'ai', text: 'Payroll details are confidential. I can connect you with an HR specialist to review the payslip with you.', time: '10:18 AM' },
      { id: 'seed-m3', sender: 'customer', text: 'Please have someone explain what changed.', time: '10:20 AM' },
      { id: 'seed-m4', sender: 'system', text: 'Escalated to HR · confidential payroll review', time: '10:20 AM' },
    ],
    aiConfidence: 64,
    sentiment: 'Frustrated',
    intent: 'Payroll and compensation',
    order: 'Employee profile',
    value: 'Confidential',
    channel: 'HR portal',
    aiSummary: 'The employee asked for an explanation of a payslip deduction. No payroll data has been accessed or verified.',
    sources: ['Payroll support process', 'HR confidentiality guidance'],
    waitSince: Date.now() - 4 * 60 * 1000,
    turnCount: 3,
  },
  {
    id: 'TKT-8818',
    customerName: 'Noah Williams',
    customerInitials: 'NW',
    subject: 'Leave balance question',
    preview: 'My leave balance looks different than expected.',
    priority: 'high',
    status: 'pending_human',
    escalationReason: 'An HR specialist should verify the employee leave record.',
    escalationCategory: 'employee_record',
    escalationSeverity: 'high',
    assignedAgent: null,
    messages: [
      { id: 'seed-n1', sender: 'customer', text: 'My leave balance does not match the days I have taken.', time: '10:11 AM' },
      { id: 'seed-n2', sender: 'ai', text: 'I cannot verify your HR record here. I am sending this to an HR specialist to review.', time: '10:12 AM' },
      { id: 'seed-n3', sender: 'system', text: 'Escalated to HR · employee record review', time: '10:12 AM' },
    ],
    aiConfidence: 71,
    sentiment: 'Concerned',
    intent: 'Benefits and leave',
    order: 'Employee profile',
    value: 'Confidential',
    channel: 'Employee portal',
    aiSummary: 'The employee reports a leave-balance discrepancy. The account record must be verified by HR.',
    sources: ['Leave request process', 'Employee record verification'],
    waitSince: Date.now() - 12 * 60 * 1000,
    turnCount: 2,
  },
  {
    id: 'TKT-8814',
    customerName: 'Elena Garcia',
    customerInitials: 'EG',
    subject: 'Workplace accommodation request',
    preview: 'I would like to discuss a confidential workplace concern.',
    priority: 'medium',
    status: 'pending_human',
    escalationReason: 'A confidential workplace matter requires direct HR support.',
    escalationCategory: 'workplace_relations',
    escalationSeverity: 'critical',
    assignedAgent: null,
    messages: [
      { id: 'seed-e1', sender: 'customer', text: 'I would like to discuss a confidential workplace accommodation.', time: '10:04 AM' },
      { id: 'seed-e2', sender: 'system', text: 'Escalated to HR · confidential discussion requested', time: '10:05 AM' },
    ],
    aiConfidence: 59,
    sentiment: 'Neutral',
    intent: 'Workplace relations',
    order: 'Employee profile',
    value: '—',
    channel: 'Employee portal',
    aiSummary: 'The employee requested a confidential discussion about a workplace accommodation. No medical details are stored in this case.',
    sources: ['Accommodation request process', 'HR confidentiality guidance'],
    waitSince: Date.now() - 18 * 60 * 1000,
    turnCount: 1,
  },
]

const liveCase: EscalationCase = {
  id: LIVE_CASE_ID,
  customerName: 'John Doe',
  customerInitials: 'JD',
  subject: 'Employee HR request',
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
      text: "Hi John! I'm HR Assist, your employee HR assistant. I can help with employee records, leave, benefits, and workplace questions.\n\nWhat can I help you with today?",
      time: nowStr(),
    },
  ],
  aiConfidence: 90,
  sentiment: 'Neutral',
  intent: 'General',
  order: 'Employee profile',
  value: '—',
  channel: 'AI Chat',
  aiSummary: '',
  sources: [],
  waitSince: null,
  turnCount: 0,
}

function createLiveCase(customer: { name: string; email: string }): EscalationCase {
  const name = customer.name.trim() || 'Employee'
  return {
    ...liveCase,
    customerName: name,
    customerEmail: customer.email,
    customerInitials: name.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase(),
    messages: [{
      id: uid(), sender: 'ai', time: nowStr(),
      text: `Hi ${name.split(/\s+/)[0]}! I'm HR Assist, your employee HR assistant. I can help with employee records, leave, benefits, and workplace questions.\n\nWhat can I help you with today?`,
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
            subject: action.subject !== 'Employee HR request' ? action.subject : c.subject,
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

// Returns escalation trigger info for sensitive employee HR requests.
export function checkEscalationRules(
  text: string,
  turnCount: number,
  confidence: number,
): { reason: string; trigger: 'manual' | 'auto' } | null {
  const humanRequest =
    /speak to (a )?(human|person|agent|representative|hr)|talk to (a )?(human|person|agent|hr)|connect me (to|with)? ?(a )?(human|person|agent|hr)|i want (a |to talk to a )?(human|person|agent|real person)|real person|want human|need a human|contact hr/i
  if (humanRequest.test(text)) {
    return { reason: 'Employee requested HR assistance', trigger: 'manual' }
  }

  const frustration =
    /this is ridiculous|unacceptable|so angry|very angry|so frustrated|very frustrated|feeling ignored|still not (resolved|addressed)|nobody (can|is) help/i
  if (frustration.test(text) && turnCount >= 2) {
    return { reason: 'Employee concern remains unresolved after multiple turns', trigger: 'auto' }
  }

  const sensitive =
    /harassment|discrimination|retaliation|workplace violence|safety incident|medical condition|disability accommodation|payroll error|salary is wrong|legal claim/i
  if (sensitive.test(text)) {
    return { reason: 'Sensitive HR topic requiring confidential specialist review', trigger: 'auto' }
  }

  if (turnCount >= 4 && confidence < 70) {
    return { reason: 'HR request unresolved after multiple assistant attempts', trigger: 'auto' }
  }

  return null
}

// Derive signal updates from an employee HR request
export function deriveSignals(text: string, currentConfidence: number): { confidence: number; sentiment: string; intent: string; subject: string } {
  const lower = text.toLowerCase()

  let intent = 'HR Operations'
  let subject = 'Employee HR request'
  if (/employee code|employee id|my profile|my details/.test(lower)) { intent = 'Employee Profile'; subject = 'Employee profile request' }
  else if (/leave|holiday|benefit|wellbeing/.test(lower)) { intent = 'Benefits and Leave'; subject = 'Benefits or leave question' }
  else if (/payroll|payslip|salary|compensation|deduction/.test(lower)) { intent = 'Payroll and Compensation'; subject = 'Payroll or compensation question' }
  else if (/harassment|discrimination|retaliation|accommodation|workplace concern/.test(lower)) { intent = 'Workplace Relations'; subject = 'Confidential workplace request' }
  else if (/policy|procedure|form|guideline/.test(lower)) { intent = 'Workplace Policy'; subject = 'HR policy question' }
  else if (/career|training|learning|performance|development/.test(lower)) { intent = 'Career and Development'; subject = 'Career or development question' }
  else if (/recruit|onboard|job application/.test(lower)) { intent = 'Recruitment'; subject = 'Recruitment or onboarding question' }

  const frustrationWords = /ridiculous|angry|frustrated|terrible|worst|useless|again|still|nobody|third time/i
  const confidentWords = /employee code|employee id|my profile|my email|i have the|here it is/i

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
