// @vitest-environment jsdom
import React from 'react'
import { afterEach, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import GoldenDataset from './GoldenDataset'

afterEach(() => {
  cleanup()
  localStorage.clear()
  vi.restoreAllMocks()
})

function fillExample() {
  fireEvent.click(screen.getByRole('button', { name: 'Add Example' }))
  fireEvent.change(screen.getByLabelText('Customer Message'), { target: { value: 'Please cancel my order.' } })
  fireEvent.change(screen.getByLabelText('Intent'), { target: { value: 'Order Cancellation' } })
  fireEvent.change(screen.getByLabelText('Escalation'), { target: { value: 'Yes' } })
  fireEvent.change(screen.getByLabelText('Gold Reply'), { target: { value: 'Your cancellation is being reviewed.' } })
}

it('adds an example with the selected intent and escalation and retains it after remount', () => {
  const view = render(<GoldenDataset />)
  fillExample()
  expect(within(screen.getByLabelText('Intent')).getAllByRole('option')).toHaveLength(12)
  fireEvent.click(screen.getByRole('button', { name: 'Save Example' }))
  const row = screen.getByText('Please cancel my order.').closest('tr')!
  expect(within(row).getByText('Order Cancellation')).toBeTruthy()
  expect(within(row).getByText('Yes')).toBeTruthy()
  expect(within(row).getByText('review')).toBeTruthy()
  expect(screen.getByText('Showing 7 of 7 records')).toBeTruthy()
  view.unmount()
  render(<GoldenDataset />)
  expect(screen.getByText('Please cancel my order.')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Add Example' }))
  expect((screen.getByLabelText('Customer Message') as HTMLTextAreaElement).value).toBe('')
})

it('rejects empty examples and discards cancelled drafts', () => {
  render(<GoldenDataset />)
  fireEvent.click(screen.getByRole('button', { name: 'Add Example' }))
  fireEvent.click(screen.getByRole('button', { name: 'Save Example' }))
  expect(screen.getByRole('alert').textContent).toContain('Enter a customer message')
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  fillExample()
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByText('Please cancel my order.')).toBeNull()
  expect(screen.getByText('Showing 6 of 6 records')).toBeTruthy()
})

it('keeps the form open when browser storage fails', () => {
  render(<GoldenDataset />)
  fillExample()
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Storage unavailable') })
  fireEvent.click(screen.getByRole('button', { name: 'Save Example' }))
  expect(screen.getByRole('alert').textContent).toContain('Unable to save')
  expect(screen.getByRole('button', { name: 'Save Example' })).toBeTruthy()
  expect(screen.getByText('Showing 6 of 6 records')).toBeTruthy()
})