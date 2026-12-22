// @vitest-environment jsdom
import React from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { LinkifiedText } from './LinkifiedText'

afterEach(cleanup)

describe('LinkifiedText', () => {
  it('renders URLs as links that open in a new tab and keeps trailing punctuation outside', () => {
    render(<p><LinkifiedText text="Go to the Service Desk: https://deloitteapac.service-now.com/spin. Then select Make a request." /></p>)

    const link = screen.getByRole('link', { name: 'https://deloitteapac.service-now.com/spin' })
    expect(link.getAttribute('href')).toBe('https://deloitteapac.service-now.com/spin')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(link.getAttribute('rel')).toBe('noopener noreferrer')
    expect(link.parentElement?.textContent).toBe('Go to the Service Desk: https://deloitteapac.service-now.com/spin. Then select Make a request.')
  })

  it('leaves text without URLs unchanged', () => {
    render(<p><LinkifiedText text="Select Make a request." /></p>)
    expect(screen.queryByRole('link')).toBeNull()
    expect(screen.getByText('Select Make a request.')).toBeTruthy()
  })
})
