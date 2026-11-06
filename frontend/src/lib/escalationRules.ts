/**
 * Auto-escalation rule engine.
 *
 * Four categories evaluated in priority order:
 *   1. Human Support Intent  — explicit human request or AI rejection
 *   2. Sensitive Issues      — payment, fraud, security, legal, personal data
 *   3. Multiple Failures     — repeated dissatisfaction or unresolved turns
 *   4. Low Confidence        — AI confidence below threshold or too many turns
 */

export type EscalationCategory =
  | 'human_request'
  | 'sensitive_topic'
  | 'multiple_failures'
  | 'low_confidence'

export type EscalationTrigger = 'manual' | 'auto'

export type EscalationMatch = {
  triggered: true
  category: EscalationCategory
  subcategory: string
  reason: string
  trigger: EscalationTrigger
  severity: 'critical' | 'high' | 'medium'
}

export type EscalationResult = EscalationMatch | { triggered: false }

// ─── Pattern library ─────────────────────────────────────────────────────────

// Category 4: Human Support Intent
const P_HUMAN_REQUEST =
  /\b(speak|talk|chat|connect|transfer|put me through|get me|want)\b.{0,20}\b(human|person|agent|representative|someone|real person|support team|live agent)\b|\breal (human|person|support)\b|\b(human|live) (support|agent|rep)\b|\bget me (a |an )?(human|agent|rep)\b|\bi want (a |an )?(human|person|agent)\b|\bneed (a |an )?(human|person|agent)\b|\bescalate (this|my|me)\b/i

const P_AI_REJECTION =
  /\b(don't|do not) (want|need) (to (talk|speak|chat) (to|with) )?(an? )?(ai|bot|robot|chatbot|automated)\b|\byou'?re (just )?(a )?(bot|ai|robot|machine)\b|\bstop (being|acting like) (a )?(bot|ai)\b|\bam i (talking|speaking|chatting) (to|with) (a )?(bot|ai|robot)\b|\bthis is (a )?(bot|ai)\b|\bi (know|can tell) (you'?re|this is) (a )?(bot|ai|automated)\b/i

// Category 3: Sensitive Topics
const P_FRAUD =
  /\b(fraud|fraudulent|scam|phishing|identity theft)\b|\bstolen (card|account|credentials|identity)\b|\bunauthorized (transaction|purchase|charge|access)\b|\bsomeone (else|other) (used|is using|accessed) my (account|card)\b|\bmy (account|card) (was|has been) (hacked|stolen|compromised)\b/i

const P_SECURITY_INCIDENT =
  /\b(security (breach|incident|alert|warning)|account (hacked|compromised|breached|taken over))\b|\bsuspicious (login|activity|access|transaction)\b|\bsomeone (is |has |)(accessing|using|logged into) my account\b|\bi (didn't|did not|never) (make|do|authorize) (this|that|the) (purchase|transaction|change)\b/i

const P_ACCOUNT_COMPROMISE =
  /\baccount (locked|suspended|disabled|blocked)\b.*\b(suspicious|hack|unauthori|someone|compromis)\b|\baccount (taken over|compromised|hacked|breached)\b|\bmy account (has been |was )?(taken over|hacked|compromised|stolen|breached)\b|\b(someone else|unauthorized) (is |has |)(accessing|using|logged into|in) my account\b|\bmy account was (hacked|compromised|stolen|taken)\b/i

const P_PAYMENT_DISPUTE =
  /\b(payment|billing|charge|transaction) (dispute|error|problem|issue|wrong|incorrect)\b|\b(dispute|contest|challenge) (a |the |this )?(charge|payment|transaction)\b|\b(wrong|incorrect|double|duplicate|extra) (charge|payment|amount|bill)\b|\bovercharged\b|\bcharged (twice|double|the wrong amount)\b/i

const P_REFUND =
  /\b(want|need|request|asking for|require) (a |my )?(refund|money back|reimbursement)\b|\b(refund|reimburse|return) (my |the )?(money|payment|amount|charge)\b|\bget (my |a )?(money|refund) back\b|\bwhen (will|do) (i|my) (get|receive) (a |my )?refund\b/i

const P_LEGAL =
  /\b(legal (action|notice|team|department|counsel|advice))\b|\b(lawyer|attorney|solicitor)\b|\b(sue|lawsuit|litigation|court)\b|\b(compliance|regulatory) (issue|complaint|concern)\b|\bgdpr\b|\bdata (protection|privacy) (officer|request|law)\b|\bright to (erasure|be forgotten|access|rectification|portability)\b/i

const P_PERSONAL_DATA =
  /\b(delete|remove|erase) (my |all )?(personal |account )?(data|information|records)\b|\b(data|personal information) (export|download|copy|access) request\b|\bwhat (data|information) (do you have|have you stored) (about|on) me\b|\bprivacy request\b|\bdata subject request\b/i

// Category 2: Multiple Failures / Dissatisfaction
const P_DISSATISFIED =
  /\b(still|again) (not|having|getting) (the same|that|this) (problem|issue|error)\b|\b(still (broken|not working|unresolved|wrong))\b|\b(didn'?t|doesn'?t|that didn'?t|that doesn'?t) (help|work|resolve|fix|solve)\b|\b(not helpful|no help|useless|waste of time)\b|\byou'?re not (understanding|getting it|helping)\b|\b(that'?s|this is) (not|the) (right|wrong|incorrect) answer\b|\b(already (told|said|explained|mentioned) this|said (this|that) already)\b|\b(this is ridiculous|unacceptable|absurd|outrageous)\b/i

const P_FRUSTRATION_STRONG =
  /\b(extremely|very|so|incredibly) (frustrated|angry|upset|annoyed|disappointed)\b|\bi'?m (done|fed up|giving up|losing patience)\b|\bthis is (terrible|horrible|awful|the worst)\b|\b(worst|terrible) (service|support|experience|company)\b|\bcomplete(ly)? useless\b|\bnobody (is |can |)helping\b/i

// ─── Helpers ─────────────────────────────────────────────────────────────────

/** Last N customer messages joined for context-window matching */
function contextWindow(priorMessages: string[], n = 2): string {
  return priorMessages.slice(-n).join(' ')
}

// ─── Rule evaluator ───────────────────────────────────────────────────────────

export function evaluateEscalationRules(params: {
  message: string
  turnCount: number
  confidence: number
  priorMessages: string[]
}): EscalationResult {
  const { message, turnCount, confidence, priorMessages } = params
  const recent = contextWindow(priorMessages)
  const full = `${message} ${recent}`

  // ── 1. Human Support Intent (manual, highest priority) ─────────────────────
  if (P_AI_REJECTION.test(message)) {
    return {
      triggered: true,
      category: 'human_request',
      subcategory: 'AI Rejection',
      reason: 'Customer rejected AI assistance and requested a human agent',
      trigger: 'manual',
      severity: 'high',
    }
  }
  if (P_HUMAN_REQUEST.test(message)) {
    return {
      triggered: true,
      category: 'human_request',
      subcategory: 'Explicit Human Request',
      reason: 'Customer explicitly requested human support',
      trigger: 'manual',
      severity: 'high',
    }
  }

  // ── 2. Sensitive Topics (auto, critical/high) ──────────────────────────────
  // Critical patterns: test only current message to avoid context-window false positives
  if (P_FRAUD.test(message)) {
    return {
      triggered: true,
      category: 'sensitive_topic',
      subcategory: 'Fraud Report',
      reason: 'Fraud or unauthorized transaction reported — requires immediate specialist review',
      trigger: 'auto',
      severity: 'critical',
    }
  }
  if (P_SECURITY_INCIDENT.test(message)) {
    return {
      triggered: true,
      category: 'sensitive_topic',
      subcategory: 'Security Incident',
      reason: 'Security incident or suspicious account activity detected',
      trigger: 'auto',
      severity: 'critical',
    }
  }
  if (P_LEGAL.test(message)) {
    return {
      triggered: true,
      category: 'sensitive_topic',
      subcategory: 'Legal Request',
      reason: 'Legal action or compliance request — must be handled by authorized personnel',
      trigger: 'auto',
      severity: 'critical',
    }
  }
  if (P_ACCOUNT_COMPROMISE.test(message)) {
    return {
      triggered: true,
      category: 'sensitive_topic',
      subcategory: 'Account Compromise',
      reason: 'Potential account compromise — identity verification required before proceeding',
      trigger: 'auto',
      severity: 'critical',
    }
  }
  // High patterns: use full context window (history relevant here)
  if (P_PERSONAL_DATA.test(full)) {
    return {
      triggered: true,
      category: 'sensitive_topic',
      subcategory: 'Personal Data Request',
      reason: 'Personal data access or deletion request (privacy rights) requires human review',
      trigger: 'auto',
      severity: 'high',
    }
  }
  if (P_PAYMENT_DISPUTE.test(full)) {
    return {
      triggered: true,
      category: 'sensitive_topic',
      subcategory: 'Payment Dispute',
      reason: 'Payment dispute requires human authorization to investigate and resolve',
      trigger: 'auto',
      severity: 'high',
    }
  }
  if (P_REFUND.test(message) && turnCount >= 1) {
    return {
      triggered: true,
      category: 'sensitive_topic',
      subcategory: 'Refund Request',
      reason: 'Refund request requires human approval and account verification',
      trigger: 'auto',
      severity: 'high',
    }
  }

  // ── 3. Multiple Failures / Repeated Dissatisfaction ────────────────────────
  if (P_FRUSTRATION_STRONG.test(message) && turnCount >= 1) {
    return {
      triggered: true,
      category: 'multiple_failures',
      subcategory: 'High Frustration',
      reason: 'Customer expressing strong frustration — immediate human intervention recommended',
      trigger: 'auto',
      severity: 'high',
    }
  }
  if (P_DISSATISFIED.test(message)) {
    if (turnCount >= 3) {
      return {
        triggered: true,
        category: 'multiple_failures',
        subcategory: 'Repeated Dissatisfaction',
        reason: `Issue unresolved after ${turnCount} AI interactions — customer repeatedly dissatisfied`,
        trigger: 'auto',
        severity: 'high',
      }
    }
    if (turnCount >= 1) {
      return {
        triggered: true,
        category: 'multiple_failures',
        subcategory: 'Failed AI Response',
        reason: 'Customer indicates AI response did not resolve their issue',
        trigger: 'auto',
        severity: 'medium',
      }
    }
  }

  // ── 4. Low Confidence ──────────────────────────────────────────────────────
  if (confidence < 50) {
    return {
      triggered: true,
      category: 'low_confidence',
      subcategory: 'Critically Low Confidence',
      reason: `AI confidence at ${confidence}% — insufficient information to provide a reliable answer`,
      trigger: 'auto',
      severity: 'high',
    }
  }
  if (confidence < 65 && turnCount >= 3) {
    return {
      triggered: true,
      category: 'low_confidence',
      subcategory: 'Low Confidence + Multiple Turns',
      reason: `Confidence at ${confidence}% after ${turnCount} turns — knowledge base lacks sufficient context`,
      trigger: 'auto',
      severity: 'medium',
    }
  }
  if (turnCount >= 5) {
    return {
      triggered: true,
      category: 'low_confidence',
      subcategory: 'Max AI Turns Reached',
      reason: `Issue unresolved after ${turnCount} AI attempts — routing to human specialist`,
      trigger: 'auto',
      severity: 'medium',
    }
  }

  return { triggered: false }
}

// ─── Handoff message generator ────────────────────────────────────────────────

export function getHandoffMessage(match: EscalationMatch): string {
  switch (match.subcategory) {
    // Human request
    case 'Explicit Human Request':
      return "Of course! I'm connecting you with a human specialist right now. They'll have the full context of our conversation and can pick up right where we left off."
    case 'AI Rejection':
      return "Understood — I'll connect you with one of our human specialists straight away. They'll be with you shortly."

    // Sensitive — critical
    case 'Fraud Report':
      return "This sounds serious. I'm immediately escalating your case to our fraud and security team — they're equipped to investigate unauthorized transactions and protect your account. Please don't make any changes until they reach you."
    case 'Security Incident':
      return "Your account security is our top priority. I'm escalating this to our security specialists right now. They'll verify your identity and secure your account. Please stand by."
    case 'Account Compromise':
      return "I'm escalating this to our account security team immediately. They'll need to verify your identity before making any changes to keep your account safe."
    case 'Legal Request':
      return "Legal and compliance matters require our specialized team. I'm connecting you with the right personnel who are authorized to handle this request."
    case 'Personal Data Request':
      return "Personal data requests (including deletion, access, or corrections) must be handled by our privacy team. I'm routing you there now — they'll follow the proper process for your jurisdiction."

    // Sensitive — high
    case 'Payment Dispute':
      return "Payment disputes require human review and authorization. I'm connecting you with our billing specialists who have the access and authority to investigate and resolve this for you."
    case 'Refund Request':
      return "Refund approvals need to be handled by our team. I'm connecting you with a specialist who can review your case and process the refund directly."

    // Multiple failures
    case 'High Frustration':
      return "I hear you, and I'm sorry this hasn't been resolved yet. I'm escalating you to one of our human specialists immediately — they'll take full ownership of your case and sort this out for you."
    case 'Repeated Dissatisfaction':
      return "I apologize that I haven't been able to resolve this for you. I'm connecting you with a human specialist now who can give your case the attention it deserves."
    case 'Failed AI Response':
      return "I want to make sure you get the right answer. Let me connect you with a specialist who can help you more effectively."

    // Low confidence
    case 'Critically Low Confidence':
      return "I want to give you accurate information, and I'm not confident I have everything I need to resolve this correctly. I'm escalating to a specialist who can look into this properly."
    case 'Low Confidence + Multiple Turns':
      return "I've been unable to fully resolve this, and I don't want to keep you waiting. I'm connecting you with a specialist who has access to more detailed information."
    case 'Max AI Turns Reached':
      return "I've done my best but I want to make sure this gets fully resolved. I'm handing this over to one of our human specialists who will take it from here."

    default:
      return "I'm connecting you with a human specialist who can help resolve this for you."
  }
}

// ─── Category metadata (for UI display) ──────────────────────────────────────

export const categoryMeta: Record<EscalationCategory, { label: string; color: string; icon: string }> = {
  human_request: {
    label: 'Human Requested',
    color: 'bg-figma-lilac text-black border-transparent',
    icon: 'HR',
  },
  sensitive_topic: {
    label: 'Sensitive Topic',
    color: 'bg-figma-pink text-black border-transparent',
    icon: 'SEC',
  },
  multiple_failures: {
    label: 'Multiple Failures',
    color: 'bg-figma-cream text-black border-transparent',
    icon: 'MF',
  },
  low_confidence: {
    label: 'Low Confidence',
    color: 'bg-figma-soft text-black border-figma-hairline',
    icon: 'LC',
  },
}
