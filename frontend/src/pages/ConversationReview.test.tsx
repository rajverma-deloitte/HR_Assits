// @vitest-environment jsdom
import React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import ConversationReview from './ConversationReview'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('row-based conversation review', () => {
  it('stacks the list, transcript, and analysis in order with one action bar', () => {
    render(<ConversationReview />)
    const list = screen.getByRole('region', { name: 'Conversations' })
    const transcript = screen.getByRole('region', { name: 'Selected conversation' })
    const analysis = screen.getByRole('region', { name: 'AI analysis' })
    expect(list.compareDocumentPosition(transcript) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(transcript.compareDocumentPosition(analysis) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.getByText('4 messages')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Approve' }).length).toBe(1)
  })

  it('searches and filters rows, including an empty result', () => {
    render(<ConversationReview />)
    fireEvent.change(screen.getByRole('combobox', { name: 'Status' }), { target: { value: 'resolved' } })
    expect(screen.queryByRole('button', { name: 'CVR-8820: Wrong Item' })).toBeNull()
    fireEvent.change(screen.getByRole('textbox', { name: 'Search conversations' }), { target: { value: 'missing-case' } })
    expect(screen.getByText('No matching conversations')).toBeTruthy()
    fireEvent.change(screen.getByRole('combobox', { name: 'Status' }), { target: { value: 'all' } })
    fireEvent.change(screen.getByRole('textbox', { name: 'Search conversations' }), { target: { value: 'john_smith' } })
    expect(screen.getByRole('button', { name: 'CVR-8820: Wrong Item' })).toBeTruthy()
  })

  it('shows the transcript and analysis for the selected row', () => {
    render(<ConversationReview />)
    fireEvent.click(screen.getByRole('button', { name: 'CVR-8819: Account Access' }))
    const transcript = screen.getByRole('region', { name: 'Conversation transcript' })
    expect(within(transcript).getByText(/I can't log into my Apple account/)).toBeTruthy()
    expect(within(transcript).queryByText(/How long will the replacement take/)).toBeNull()
    expect(screen.getByText('1 message')).toBeTruthy()
    expect(within(screen.getByRole('region', { name: 'AI analysis' })).getByText('Account Access')).toBeTruthy()
  })

  it('adds a response to the selected conversation without leaking it to another case', () => {
    vi.spyOn(Date.prototype, 'toLocaleTimeString').mockReturnValue('3:00 PM')
    render(<ConversationReview />)
    const composer = screen.getByRole('textbox', { name: 'Response' })
    const send = screen.getByRole('button', { name: 'Send response' }) as HTMLButtonElement
    expect(send.disabled).toBe(true)
    fireEvent.change(composer, { target: { value: 'Your replacement is confirmed.' } })
    fireEvent.click(send)
    const transcript = screen.getByRole('region', { name: 'Conversation transcript' })
    expect(within(transcript).getByText('Your replacement is confirmed.')).toBeTruthy()
    expect((composer as HTMLTextAreaElement).value).toBe('')
    fireEvent.click(screen.getByRole('button', { name: 'CVR-8819: Account Access' }))
    expect(within(transcript).queryByText('Your replacement is confirmed.')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'CVR-8820: Wrong Item' }))
    expect(within(transcript).getByText('Your replacement is confirmed.')).toBeTruthy()
  })

  it.each([['Approve', 'approved'], ['Reject', 'flagged for review'], ['Escalate', 'escalated']])('handles %s in the review toolbar', (action, outcome) => {
    render(<ConversationReview />)
    fireEvent.click(screen.getByRole('button', { name: action}))
    expect(screen.getByRole('status').textContent).toBe(`CVR-8820 ${outcome}.`)
  })

  it('loads the AI draft and human edit into the response field', () => {
    render(<ConversationReview />)
    fireEvent.click(screen.getByText('Suggested replies'))
    fireEvent.click(screen.getByRole('button', { name: 'Use AI draft' }))
    expect((screen.getByRole('textbox', { name: 'Response' }) as HTMLTextAreaElement).value).toContain('We sincerely apologize')
    fireEvent.click(screen.getByRole('button', { name: 'Use human edit' }))
    expect((screen.getByRole('textbox', { name: 'Response' }) as HTMLTextAreaElement).value).toContain('So sorry about this mix-up')
  })
})