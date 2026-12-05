import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import App from '../src/App'
import spreads from './fixtures/stats-spread.json'

function selectPanel(name: string) {
  fireEvent.click(screen.getByRole('tab', { name }))
  return within(screen.getByRole('tabpanel', { name }))
}

function enter(field: HTMLElement, value: string) {
  fireEvent.change(field, { target: { value } })
}

it('keeps the Stats, Finance, RREF, and inverse results separate in one session', async ({ annotate }) => {
  render(<App />)
  const stats = selectPanel('stats')
  const decimals = new Intl.NumberFormat(undefined, { maximumFractionDigits: 10 })
  for (const { name, input, population, sample } of spreads) {
    enter(stats.getByLabelText('Data values'), input.join(', '))
    const spread = stats.getByTestId('stats-mean').textContent!.split(' · ').slice(2).join(' · ')
    const sampleText = sample === null ? 'needs n ≥ 2' : decimals.format(sample)
    expect(spread, name).toBe(`population σ ${decimals.format(population)} · sample s ${sampleText} · n=${input.length}`)
    await annotate(`${name}: ${spread}`)
  }
  enter(stats.getByLabelText(/regression x values/i), '1, 2, 3, 4')
  enter(stats.getByLabelText(/regression y values/i), '9, 4, 6, 1')
  const fit = stats.getByTestId('regression-slope').textContent
  expect(fit).toBe(`Regression slope ${decimals.format(-2.2)} · intercept ${decimals.format(10.5)} · r² ${decimals.format(0.7117647059)}`)
  await annotate(fit!)

  const finance = selectPanel('finance')
  enter(finance.getByLabelText(/present value/i), '100')
  enter(finance.getByLabelText(/rate percent/i), '1e-16')
  enter(finance.getByLabelText('Periods'), '12')
  enter(finance.getByLabelText('Payment'), '25')
  const balance = finance.getByTestId('future-value').textContent
  expect(balance).toBe('Future value: $400.00 (payments at the end of each period)')
  await annotate(balance!)

  // Matrix exposes both operations as live fields in the same panel.
  const matrix = selectPanel('matrix')
  const reduced = matrix.getByTestId('matrix-rref')
  const inverted = matrix.getByTestId('matrix-inverse')
  const rrefField = matrix.getByLabelText(/rref matrix rows/i)
  const identity = '[1, 0]\n[0, 1]'
  const reciprocal = '[1e-12, 0]\n[0, 1e-12]'
  enter(rrefField, '1e-14, 2e-14; 3e-14, 4e-14')
  expect(reduced.textContent).toBe(identity)
  enter(matrix.getByLabelText(/square matrix rows/i), '1e12, 0; 0, 1e12')
  expect(reduced.textContent).toBe(identity)
  expect(inverted.textContent).toBe(reciprocal)
  await annotate(`RREF: ${reduced.textContent}; inverse: ${inverted.textContent}`)
  enter(rrefField, '0, 0; 0, 0')
  expect(reduced.textContent).toBe('[0, 0]\n[0, 0]')
  expect(inverted.textContent).toBe(reciprocal)
})
