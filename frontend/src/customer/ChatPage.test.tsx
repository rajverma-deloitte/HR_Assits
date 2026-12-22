// @vitest-environment jsdom
import React, { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { EscalationProvider, LIVE_CASE_ID, useEscalation } from '../lib/escalation'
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

function HistorySeeder() {
  const { dispatch } = useEscalation()
  return <button onClick={() => {
    for (let index = 0; index < 14; index++) {
      dispatch({
        type: 'ADD_MESSAGE',
        caseId: LIVE_CASE_ID,
        message: { id: `history-${index}`, sender: index % 2 === 0 ? 'customer' : 'ai', text: index === 13 ? 'a'.repeat(4100) : `Turn ${index}`, time: '10:00' },
      })
    }
    dispatch({
      type: 'ADD_MESSAGE', caseId: LIVE_CASE_ID,
      message: { id: 'system-note', sender: 'system', text: 'Internal system event', time: '10:00' },
    })
  }}>Seed history</button>
}

describe('employee AssistIQ assistance', () => {
  it('uses the signed-in employee identity and preserves it when starting a new chat', () => {
    render(<EscalationProvider customer={{ name: 'Naveen Kumar', email: 'naveen@example.com' }}><ChatPage /></EscalationProvider>)
    expect(screen.queryByText('Naveen Kumar')).toBeNull()
    expect(screen.queryByText('naveen@example.com')).toBeNull()
    expect(screen.getByText('NK')).toBeTruthy()
    expect(screen.getByText(/Hi Naveen!/)).toBeTruthy()
    expect(screen.queryByText('John Doe')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /New Chat/i }))
    expect(screen.getByText('NK')).toBeTruthy()
    expect(screen.getByText(/Hi Naveen!/)).toBeTruthy()
    expect(screen.queryByText(/Hi John!/)).toBeNull()
  })

  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ result: {
        generated_response: 'An HR specialist can review your leave request.',
        escalation: { decision: 'ESCALATE', reason: 'Confidential HR review required' },
      } }),
    }))
    Element.prototype.scrollIntoView = vi.fn()
    Element.prototype.scrollTo = vi.fn()
  })

  afterEach(() => {
    cleanup()
    vi.unstubAllGlobals()
  })

  async function requestHRAssistance() {
    render(<Portal />)
    fireEvent.click(screen.getByRole('button', { name: 'What is my employee code?' }))
    await screen.findByText('An HR specialist can review your leave request.')
  }

  it('shows the backend reason when an employee profile is not linked', async () => {
    vi.mocked(fetch).mockResolvedValueOnce({
      ok: false,
      status: 403,
      json: async () => ({ detail: 'Your account is not linked to an employee profile.' }),
    } as Response)
    render(<Portal />)

    fireEvent.change(screen.getByPlaceholderText('Type your message...'), {
      target: { value: 'What is my employee code?' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))

    expect(await screen.findByText('Your account is not linked to an employee profile.')).toBeTruthy()
  })

  it('organizes the agent workspace into searchable full-width sections', () => {
    render(<EscalationProvider><AgentWorkspace /></EscalationProvider>)
    const queue = screen.getByRole('region', { name: 'HR review queue' })
    const conversation = screen.getByRole('region', { name: 'HR request conversation' })
    const context = screen.getByRole('region', { name: 'HR request context' })
    expect(queue.compareDocumentPosition(conversation) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(conversation.compareDocumentPosition(context) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    fireEvent.change(screen.getByPlaceholderText('Search HR requests'), { target: { value: 'Noah' } })
    expect(within(queue).queryByText('Maya Chen')).toBeNull()
    fireEvent.click(within(queue).getByRole('button', { name: /Noah Williams/ }))
    expect(within(conversation).getByText('Noah Williams')).toBeTruthy()
    expect(within(conversation).getAllByRole('button', { name: 'Take request' }).length).toBe(1)
    fireEvent.change(screen.getByPlaceholderText('Search HR requests'), { target: { value: 'no-match' } })
    expect(within(queue).getByText('No matching cases')).toBeTruthy()
  })

  it('keeps employee details and HR context accessible', () => {
    render(<EscalationProvider><AgentWorkspace /></EscalationProvider>)
    const context = screen.getByRole('region', { name: 'HR request context' })
    expect(within(context).getByRole('tab', { name: 'Employee' }).getAttribute('aria-selected')).toBe('true')
    expect(within(context).getByText('Employee profile')).toBeTruthy()
    fireEvent.change(within(context).getByPlaceholderText('Add a note visible only to HR'), { target: { value: 'Payroll review requested' } })
    fireEvent.click(within(context).getByRole('tab', { name: 'HR context' }))
    expect(within(context).getByRole('tabpanel', { name: 'HR context' })).toBeTruthy()
    expect(within(context).getByText('Why HR review is needed')).toBeTruthy()
    fireEvent.click(within(context).getByRole('tab', { name: 'Employee' }))
    expect((within(context).getByPlaceholderText('Add a note visible only to HR') as HTMLInputElement).value).toBe('Payroll review requested')
  })

  it('keeps the compact agent header and claim action usable', () => {
    render(<EscalationProvider><AgentWorkspace /></EscalationProvider>)
    expect(screen.getByRole('heading', { name: 'HR Case Workspace', level: 1 })).toBeTruthy()
    const summary = screen.getByRole('group', { name: 'HR request queue summary' })
    expect(summary.textContent).toContain('3 waiting')
    expect(summary.textContent).toContain('0 active')
    fireEvent.click(screen.getByRole('button', { name: 'Take next request' }))
    expect(summary.textContent).toContain('2 waiting')
    expect(summary.textContent).toContain('1 active')
    expect(screen.getByText("You've taken HR request TKT-8821. The employee has been notified.")).toBeTruthy()
  })

  it('queues John with his conversation, claims him, and delivers the agent reply', async () => {
    await requestHRAssistance()
    fireEvent.click(screen.getByRole('button', { name: 'Contact HR' }))
    fireEvent.click(screen.getByRole('button', { name: 'Switch portal' }))

    expect(screen.getAllByText('John Doe').length).toBeGreaterThan(0)
    expect(screen.getByText('What is my employee code?', { selector: 'div.inline-block' })).toBeTruthy()
    expect(screen.getByText('An HR specialist can review your leave request.')).toBeTruthy()
    fireEvent.click(screen.getAllByText('Maya Chen')[0])
    fireEvent.click(screen.getByRole('button', { name: 'Take next request' }))
    expect(screen.getByText("You've taken HR request LIVE-001. The employee has been notified.")).toBeTruthy()

    const composer = screen.getByRole('textbox', { name: 'HR response to employee' })
    fireEvent.change(composer, { target: { value: 'John, I will follow up with HR.' } })
    fireEvent.click(screen.getByRole('button', { name: /send reply/i }))
    fireEvent.click(screen.getByRole('button', { name: 'Switch portal' }))
    expect(screen.getByText('John, I will follow up with HR.')).toBeTruthy()
    expect(screen.getByText('HR Specialist joined the conversation')).toBeTruthy()
  })

  it('keeps John with AI when he declines the offered handoff', async () => {
    await requestHRAssistance()
    fireEvent.click(screen.getByRole('button', { name: 'Continue with AI' }))
    fireEvent.click(screen.getByRole('button', { name: 'Switch portal' }))
    await waitFor(() => expect(screen.queryByText('John Doe')).toBeNull())
  })

  it('allows taking John directly from the case header', async () => {
    await requestHRAssistance()
    fireEvent.click(screen.getByRole('button', { name: 'Contact HR' }))
    fireEvent.click(screen.getByRole('button', { name: 'Switch portal' }))
    fireEvent.click(screen.getAllByRole('button', { name: 'Take request' })[0])
    expect((screen.getByRole('textbox', { name: 'HR response to employee' }) as HTMLTextAreaElement).value).toContain('Hi John')
    fireEvent.click(screen.getByRole('button', { name: 'Switch portal' }))
    expect(screen.getByText('HR Specialist is helping you')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'New Chat' }).hasAttribute('disabled')).toBe(true)
  })

  it('keeps reply typing in a native textarea and clears it after sending', async () => {
    await requestHRAssistance()
    fireEvent.click(screen.getByRole('button', { name: 'Contact HR' }))
    fireEvent.click(screen.getByRole('button', { name: 'Switch portal' }))
    fireEvent.click(screen.getAllByRole('button', { name: 'Take request' })[0])

    const composer = screen.getByRole('textbox', { name: 'HR response to employee' }) as HTMLTextAreaElement
    expect(composer.tagName).toBe('TEXTAREA')
    expect(composer.dir).toBe('ltr')
    for (const value of ['H', 'He', 'Hello John']) {
      fireEvent.change(composer, { target: { value } })
      expect(composer.value).toBe(value)
      expect(screen.getByRole('textbox', { name: 'HR response to employee' })).toBe(composer)
    }
    fireEvent.click(screen.getByRole('button', { name: 'Improve draft' }))
    expect(composer.value).toContain('Hi John,')
    fireEvent.change(composer, { target: { value: 'Hello John' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send reply' }))
    expect(composer.value).toBe('')
    expect((screen.getByRole('button', { name: 'Send reply' }) as HTMLButtonElement).disabled).toBe(true)
    expect(screen.getByText('Hello John')).toBeTruthy()
  })

  it('allows employee messages after HR assignment without calling AI', async () => {
    await requestHRAssistance()
    fireEvent.click(screen.getByRole('button', { name: 'Contact HR' }))
    expect((screen.getByPlaceholderText('Human agent has been requested') as HTMLInputElement).disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Switch portal' }))
    fireEvent.click(screen.getAllByRole('button', { name: 'Take request' })[0])
    fireEvent.click(screen.getByRole('button', { name: 'Switch portal' }))

    const input = screen.getByPlaceholderText('Type your message...') as HTMLInputElement
    expect(input.disabled).toBe(false)
    const requestsBeforeMessage = vi.mocked(fetch).mock.calls.length
    fireEvent.change(input, { target: { value: 'My leave dates are July 10 through July 12.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    expect(input.value).toBe('')
    expect(screen.getByText('My leave dates are July 10 through July 12.')).toBeTruthy()
    expect(vi.mocked(fetch).mock.calls.length).toBe(requestsBeforeMessage)
    fireEvent.change(input, { target: { value: '   ' } })
    expect((screen.getByRole('button', { name: 'Send' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Switch portal' }))
    expect(screen.getByText('My leave dates are July 10 through July 12.', { selector: 'div.inline-block' })).toBeTruthy()
  })

  it.each([true, false])('disables and dims the composer until a request finishes (success: %s)', async success => {
    let finishRequest!: (response: Response) => void
    vi.mocked(fetch).mockImplementationOnce(() => new Promise<Response>(resolve => { finishRequest = resolve }))
    render(<Portal />)
    const input = screen.getByPlaceholderText('Type your message...') as HTMLInputElement
    fireEvent.change(input, { target: { value: 'How do I request annual leave?' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    const sending = screen.getByRole('button', { name: 'Waiting...' }) as HTMLButtonElement
    expect(input.disabled).toBe(true)
    expect(sending.disabled).toBe(true)
    expect(input.className).toContain('disabled:opacity-60')
    expect(sending.className).toContain('disabled:opacity-50')
    expect(input.closest('form')?.getAttribute('aria-busy')).toBe('true')
    fireEvent.submit(input.closest('form')!)
    expect(vi.mocked(fetch).mock.calls).toHaveLength(1)
    finishRequest({
      ok: success, status: success ? 200 : 503,
      json: async () => success ? { generated_response: 'Please submit the request through the HR portal.' } : {},
    } as Response)
    await waitFor(() => expect(input.disabled).toBe(false))
    expect(input.closest('form')?.getAttribute('aria-busy')).toBe('false')
    fireEvent.change(input, { target: { value: 'Another question' } })
    expect((screen.getByRole('button', { name: 'Send' }) as HTMLButtonElement).disabled).toBe(false)
  })

  it('resets an HR conversation with New Chat', async () => {
    await requestHRAssistance()
    fireEvent.click(screen.getByRole('button', { name: 'New Chat' }))
    expect(screen.queryByText('An HR specialist can review your leave request.')).toBeNull()
    expect(screen.getByRole('button', { name: 'What is my employee code?' })).toBeTruthy()
  })

  it('sends earlier employee and AI turns with a follow-up, and clears them for New Chat', async () => {
    await requestHRAssistance()
    fireEvent.click(screen.getByRole('button', { name: 'Continue with AI' }))
    const input = screen.getByPlaceholderText('Type your message...')
    fireEvent.change(input, { target: { value: 'Where do I find the annual leave form?' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    await waitFor(() => expect(vi.mocked(fetch).mock.calls.length).toBe(2))
    const followUp = JSON.parse(String(vi.mocked(fetch).mock.calls[1][1]?.body))
    expect(followUp.message).toBe('Where do I find the annual leave form?')
    expect(followUp.history).toContainEqual({ role: 'user', text: 'What is my employee code?' })
    expect(followUp.history).toContainEqual({
      role: 'assistant', text: 'An HR specialist can review your leave request.',
    })

    expect(followUp.history.some((turn: { text: string }) => turn.text === followUp.message)).toBe(false)
    await screen.findByRole('button', { name: 'Continue with AI' })
    fireEvent.click(screen.getByRole('button', { name: 'New Chat' }))
    fireEvent.click(screen.getByRole('button', { name: 'What is my employee code?' }))
    await waitFor(() => expect(vi.mocked(fetch).mock.calls.length).toBe(3))
    const newChat = JSON.parse(String(vi.mocked(fetch).mock.calls[2][1]?.body))
    expect(newChat.history.some((turn: { text: string }) => turn.text === 'Where do I find the annual leave form?')).toBe(false)
    expect(newChat.history.some((turn: { text: string }) => turn.text === 'An HR specialist can review your leave request.')).toBe(false)
  })

  it('bounds outgoing history and excludes system events', async () => {
    render(<EscalationProvider><HistorySeeder /><ChatPage /></EscalationProvider>)
    fireEvent.click(screen.getByRole('button', { name: 'Seed history' }))
    fireEvent.change(screen.getByPlaceholderText('Type your message...'), { target: { value: 'Continue' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    await waitFor(() => expect(vi.mocked(fetch).mock.calls.length).toBe(1))
    const request = JSON.parse(String(vi.mocked(fetch).mock.calls[0][1]?.body))
    expect(request.history).toHaveLength(12)
    expect(request.history[0]).toEqual({ role: 'user', text: 'Turn 2' })
    expect(request.history[11]).toEqual({ role: 'assistant', text: 'a'.repeat(4000) })
    expect(request.history.some((turn: { text: string }) => turn.text === 'Internal system event')).toBe(false)
    await screen.findByText('An HR specialist can review your leave request.')
  })

  it('does not offer a handoff without a backend escalation', async () => {
    vi.mocked(fetch).mockResolvedValue({
      ok: true,
      json: async () => ({ generated_response: 'Please review the employee leave policy.' }),
    } as Response)
    render(<Portal />)
    fireEvent.click(screen.getByRole('button', { name: 'What is my employee code?' }))
    await screen.findByText('Please review the employee leave policy.')
    expect(screen.queryByRole('button', { name: 'Contact HR' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Switch portal' }))
    expect(screen.queryByText('John Doe')).toBeNull()
  })

  it.each([
    { ok: false, status: 503, json: async () => ({}) },
    { ok: true, json: async () => ({}) },
  ])('handles an unsuccessful HR response without queueing an employee', async response => {
    vi.mocked(fetch).mockResolvedValue(response as Response)
    render(<Portal />)
    const input = screen.getByPlaceholderText('Type your message...')
    fireEvent.change(input, { target: { value: 'Please explain my benefits' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send' }))
    await screen.findByText("Sorry, I couldn't connect to the AssistIQ right now. Please try again.")
    expect(screen.queryByRole('button', { name: 'Contact HR' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Switch portal' }))
    expect(screen.queryByText('John Doe')).toBeNull()
  })
})

describe('employee header', () => {
  afterEach(cleanup)

  it('shows compact navigation without promotional or account clutter', () => {
    const onNavigate = vi.fn()
    render(<CustomerLayout activePage="home" onNavigate={onNavigate}><div>HR content</div></CustomerLayout>)
    expect(screen.queryByText('AI support, available 24/7')).toBeNull()
    expect(screen.queryByText('john@example.com')).toBeNull()
    expect(screen.queryByText('AI Online')).toBeNull()
    expect(screen.getByRole('group', { name: 'Signed in as John Doe' })).toBeTruthy()
    const navigation = screen.getByRole('navigation', { name: 'Employee navigation' })
    expect(within(navigation).getByRole('button', { name: 'HR Home' }).getAttribute('aria-current')).toBe('page')
    for (const [name, destination] of [['HR Home', 'home'], ['Ask HR', 'chat'], ['My HR Requests', 'requests'], ['My Profile', 'profile']]) {
      fireEvent.click(within(navigation).getByRole('button', { name }))
      expect(onNavigate).toHaveBeenLastCalledWith(destination)
    }
    fireEvent.click(screen.getByRole('button', { name: 'AssistIQ' }))
    expect(onNavigate).toHaveBeenLastCalledWith('home')
  })

  it('opens and closes the mobile navigation after selecting a destination', () => {
    const onNavigate = vi.fn()
    render(<CustomerLayout activePage="chat" onNavigate={onNavigate}><div>HR content</div></CustomerLayout>)
    fireEvent.click(screen.getByRole('button', { name: 'Open menu' }))
    expect(screen.getByRole('button', { name: 'Close menu' }).getAttribute('aria-expanded')).toBe('true')
    const mobileMenu = screen.getByRole('navigation', { name: 'Mobile employee navigation' })
    fireEvent.click(mobileMenu.querySelectorAll('button')[1])
    expect(onNavigate).toHaveBeenLastCalledWith('chat')
    expect(screen.queryByRole('navigation', { name: 'Mobile employee navigation' })).toBeNull()
  })
})