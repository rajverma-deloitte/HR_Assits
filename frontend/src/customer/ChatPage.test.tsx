// @vitest-environment jsdom
import React, { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { EscalationProvider } from '../lib/escalation'
import AgentWorkspace from '../pages/AgentWorkspace'
import ChatPage from './ChatPage'
import CustomerLayout from './CustomerLayout'

function Portal() {
  const [agentView, setAgentView] = useState(false)
  return (
    <EscalationProvider>
      <button onClick={() => setAgentView(!agentView)}>Switch portal</button>
      {agentView ? <AgentWorkspace /> : <ChatPage />}
    </EscalationProvider>
  )
}

describe('customer handoff', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ result: {
        generated_response: 'A specialist can investigate your missing order.',
        escalation: { decision: 'ESCALATE', reason: 'Delivery investigation required' },
      } }),
    }))
    Element.prototype.scrollIntoView = vi.fn()
    Element.prototype.scrollTo = vi.fn()
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  async function requestSupport() {
    render(<Portal />)
    fireEvent.click(screen.getByRole('button', { name: 'Track my order' }))
    await screen.findByText('A specialist can investigate your missing order.')
  }

  it('organizes the agent workspace into searchable full-width sections', () => {
    render(<EscalationProvider><AgentWorkspace /></EscalationProvider>)
    const queue = screen.getByRole('region', { name: 'Escalation queue' })
    const conversation = screen.getByRole('region', { name: 'Case conversation' })
    const context = screen.getByRole('region', { name: 'Case context' })
    expect(queue.compareDocumentPosition(conversation) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(conversation.compareDocumentPosition(context) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    fireEvent.change(screen.getByPlaceholderText('Search cases'), { target: { value: 'Noah' } })
    expect(within(queue).queryByText('Maya Chen')).toBeNull()
    fireEvent.click(within(queue).getByRole('button', { name: /Noah Williams/ }))
    expect(within(conversation).getByText('Noah Williams')).toBeTruthy()
    expect(within(conversation).getAllByRole('button', { name: 'Take case' }).length).toBe(1)
    fireEvent.change(screen.getByPlaceholderText('Search cases'), { target: { value: 'no-match' } })
    expect(within(queue).getByText('No matching cases')).toBeTruthy()
  })

  it('keeps compact customer details and AI context accessible', () => {
    render(<EscalationProvider><AgentWorkspace /></EscalationProvider>)
    const context = screen.getByRole('region', { name: 'Case context' })
    expect(within(context).getByRole('tab', { name: 'Customer' }).getAttribute('aria-selected')).toBe('true')
    expect(within(context).getByText('#APP-48291')).toBeTruthy()
    fireEvent.change(within(context).getByPlaceholderText('Add a note visible only to agents'), { target: { value: 'Carrier investigation requested' } })
    fireEvent.click(within(context).getByRole('tab', { name: 'AI context' }))
    expect(within(context).getByRole('tabpanel', { name: 'AI context' })).toBeTruthy()
    expect(within(context).getByText('Why this was escalated')).toBeTruthy()
    fireEvent.click(within(context).getByRole('tab', { name: 'Customer' }))
    expect((within(context).getByPlaceholderText('Add a note visible only to agents') as HTMLInputElement).value).toBe('Carrier investigation requested')
  })

  it('keeps the compact agent header and claim action usable', () => {
    render(<EscalationProvider><AgentWorkspace /></EscalationProvider>)
    expect(screen.getByRole('heading', { name: 'Agent Workspace', level: 1 })).toBeTruthy()
    const summary = screen.getByRole('group', { name: 'Case queue summary' })
    expect(summary.textContent).toContain('3 waiting')
    expect(summary.textContent).toContain('0 active')
    fireEvent.click(screen.getByRole('button', { name: 'Claim next case' }))
    expect(summary.textContent).toContain('2 waiting')
    expect(summary.textContent).toContain('1 active')
    expect(screen.getByText("You've taken case TKT-8821. The customer has been notified.")).toBeTruthy()
  })

  it('queues John with his conversation, claims him, and delivers the agent reply', async () => {
    await requestSupport()
    fireEvent.click(screen.getByRole('button', { name: 'Contact human agent' }))
    fireEvent.click(screen.getByRole('button', { name: 'Switch portal' }))

    expect(screen.getAllByText('John Doe').length).toBeGreaterThan(0)
    expect(screen.getByText('Track my order', { selector: 'div.inline-block' })).toBeTruthy()
    expect(screen.getByText('A specialist can investigate your missing order.')).toBeTruthy()
    fireEvent.click(screen.getAllByText('Maya Chen')[0])
    fireEvent.click(screen.getByRole('button', { name: 'Claim next case' }))
    expect(screen.getByText('You\'ve taken case LIVE-001. The customer has been notified.')).toBeTruthy()

    const composer = screen.getByRole('textbox', { name: 'Reply to customer' })
    fireEvent.change(composer, { target: { value: 'John, I am checking your delivery.' } })
    fireEvent.click(screen.getByRole('button', { name: /send reply/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Switch portal' }))
    expect(screen.getByText('John, I am checking your delivery.')).toBeTruthy()
    expect(screen.getByText('Jordan Lee joined the conversation')).toBeTruthy()
  })

  it('keeps John with AI when he declines the offered handoff', async () => {
    await requestSupport()
    fireEvent.click(screen.getByRole('button', { name: 'Continue with AI' }))
    fireEvent.click(screen.getByRole('button', { name: 'Switch portal' }))
    await waitFor(() => expect(screen.queryByText('John Doe')).toBeNull())
  })

  it('allows taking John directly from the case header', async () => {
    await requestSupport()
    fireEvent.click(screen.getByRole('button', { name: 'Contact human agent' }))
    fireEvent.click(screen.getByRole('button', { name: 'Switch portal' }))
    fireEvent.click(screen.getAllByRole('button', { name: 'Take case' })[0])
    expect((screen.getByRole('textbox', { name: 'Reply to customer' }) as HTMLTextAreaElement).value).toContain('Hi John')
    fireEvent.click(screen.getByRole('button', { name: 'Switch portal' }))
    expect(screen.getByText('Jordan Lee is helping you')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'New Chat' }).hasAttribute('disabled')).toBe(true)
  })

  it('keeps reply typing in a native textarea and clears it after sending', async () => {
    await requestSupport()
    fireEvent.click(screen.getByRole('button', { name: 'Contact human agent' }))
    fireEvent.click(screen.getByRole('button', { name: 'Switch portal' }))
    fireEvent.click(screen.getAllByRole('button', { name: 'Take case' })[0])

    const composer = screen.getByRole('textbox', { name: 'Reply to customer' }) as HTMLTextAreaElement
    expect(composer.tagName).toBe('TEXTAREA')
    expect(composer.dir).toBe('ltr')
    for (const value of ['H', 'He', 'Hello John']) {
      fireEvent.change(composer, { target: { value } })
      expect(composer.value).toBe(value)
      expect(screen.getByRole('textbox', { name: 'Reply to customer' })).toBe(composer)
    }
    fireEvent.click(screen.getByRole('button', { name: 'Improve draft' }))
    expect(composer.value).toContain("Hi John, I've reviewed everything")
    fireEvent.change(composer, { target: { value: 'Hello John' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send reply' }))
    expect(composer.value).toBe('')
    expect((screen.getByRole('button', { name: 'Send reply' }) as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByText('Hello John')).toBeTruthy()
  })

  it('allows customer messages after assignment without calling AI', async () => {
    await requestSupport()
    fireEvent.click(screen.getByRole('button', { name: 'Contact human agent' }))
    expect((screen.getByPlaceholderText('Human agent has been requested') as HTMLInputElement).disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Switch portal' }))
    fireEvent.click(screen.getAllByRole('button', { name: 'Take case' })[0])
    fireEvent.click(screen.getByRole('button', { name: 'Switch portal' }))

    const input = screen.getByPlaceholderText('Type your message...') as HTMLInputElement
    expect(input.disabled).toBe(false)
    const requestsBeforeMessage = vi.mocked(fetch).mock.calls.length
    fireEvent.change(input, { target: { value: 'Here is my delivery address.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send', exact: true }))
    expect(input.value).toBe('')
    expect(screen.getByText('Here is my delivery address.')).toBeTruthy()
    expect(vi.mocked(fetch).mock.calls.length).toBe(requestsBeforeMessage)
    fireEvent.change(input, { target: { value: '   ' } })
    expect((screen.getByRole('button', { name: 'Send', exact: true }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Switch portal' }))
    expect(screen.getByText('Here is my delivery address.', { selector: 'div.inline-block' })).toBeTruthy()
  })

  it('resets an AI conversation with New Chat', async () => {
    await requestSupport()
    fireEvent.click(screen.getByRole('button', { name: 'New Chat' }))
    expect(screen.queryByText('A specialist can investigate your missing order.')).toBeNull()
    expect(screen.getByRole('button', { name: 'Track my order' })).toBeTruthy()
  })

  it('does not offer a handoff without a backend escalation', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: async () => ({ generated_response: 'Your delivery is on its way.' }),
    } as Response)
    render(<Portal />)
    fireEvent.click(screen.getByRole('button', { name: 'Track my order' }))
    await screen.findByText('Your delivery is on its way.')
    expect(screen.queryByRole('button', { name: 'Contact human agent' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Switch portal' }))
    expect(screen.queryByText('John Doe')).toBeNull()
  })

  it.each([
    { ok: false, status: 503, json: async () => ({}) },
    { ok: true, json: async () => ({}) },
  ])('handles an unsuccessful backend response without queueing John', async response => {
    vi.mocked(fetch).mockResolvedValue(response as Response)
    render(<Portal />)
    const input = screen.getByPlaceholderText('Type your message...')
    fireEvent.change(input, { target: { value: 'Please find my order' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    await screen.findByText("Sorry, I couldn't connect to the support system right now. Please try again.")
    expect(screen.queryByRole('button', { name: 'Contact human agent' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Switch portal' }))
    expect(screen.queryByText('John Doe')).toBeNull()
  })
})

describe('customer header', () => {
  afterEach(cleanup)

  it('shows compact navigation without promotional or account clutter', () => {
    const onNavigate = vi.fn()
    render(<CustomerLayout activePage="home" onNavigate={onNavigate}><div>Support content</div></CustomerLayout>)
    expect(screen.queryByText('AI support, available 24/7')).toBeNull()
    expect(screen.queryByText('john@example.com')).toBeNull()
    expect(screen.queryByText('AI Online')).toBeNull()
    expect(screen.getByRole('group', { name: 'Signed in as John Doe' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Support Home', exact: true }).getAttribute('aria-current')).toBe('page')
    for (const [name, destination] of [['Support Home', 'home'], ['Chat with AI', 'chat'], ['My Tickets', 'tickets'], ['Order Status', 'orders']]) {
      fireEvent.click(screen.getByRole('button', { name, exact: true }))
      expect(onNavigate).toHaveBeenLastCalledWith(destination)
    }
    fireEvent.click(screen.getByRole('button', { name: 'SupportMind', exact: true }))
    expect(onNavigate).toHaveBeenLastCalledWith('home')
  })

  it('opens and closes the mobile navigation after selecting a destination', () => {
    const onNavigate = vi.fn()
    render(<CustomerLayout activePage="chat" onNavigate={onNavigate}><div>Support content</div></CustomerLayout>)
    fireEvent.click(screen.getByRole('button', { name: 'Open menu' }))
    expect(screen.getByRole('button', { name: 'Close menu' }).getAttribute('aria-expanded')).toBe('true')
    const mobileMenu = screen.getByRole('navigation', { name: 'Mobile support navigation' })
    fireEvent.click(mobileMenu.querySelectorAll('button')[1])
    expect(onNavigate).toHaveBeenLastCalledWith('chat')
    expect(screen.queryByRole('navigation', { name: 'Mobile support navigation' })).toBeNull()
  })
})