// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { useQueryClient } from '@tanstack/react-query'
import { expect, it } from 'vitest'
import Home from './(marketing)/page'
import { QueryProvider } from '../providers/query'
it('renders the brand and Hindi copy', () => {
  render(
    <QueryProvider>
      <Home />
    </QueryProvider>,
  )
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
    'Your Dream Wedding. Beautifully Organized.',
  )
  expect(screen.getByText('Rahul & Priya’s Wedding')).toBeTruthy()
  expect(screen.getByText(/जश्न/).lang).toBe('hi')
})

it('retains the query client across renders within one provider', () => {
  const clients = new Set()
  function Observer() {
    const client = useQueryClient()
    clients.add(client)
    return null
  }
  const view = render(
    <QueryProvider>
      <Observer />
    </QueryProvider>,
  )
  view.rerender(
    <QueryProvider>
      <Observer />
    </QueryProvider>,
  )
  expect(clients.size).toBe(1)
  view.unmount()
})
