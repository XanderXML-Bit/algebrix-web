import { writeFileSync } from 'node:fs'
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import App from '../src/App'

const cases = [
  ['asymmetric pair', '2, -1; 1, 3'],
  ['dependent rows', '1, -2; -2, 4'],
  ['negated first row', '-2, 1; 1, 3'],
  ['scaled rows', '0.125, -0.0625; 0.125, 0.375'],
  ['dense triple', '2, -1, 0; 1, 2, 1; 0, -1, 3'],
  ['small off-diagonal', '2, 4e-13; 0, -1'],
  ['scaled signed cycle', '0, -1e13, 0; 0, 0, 2e13; 4e13, 0, 0'],
]

function enter(text: string) {
  const field = screen.getByRole('textbox', { name: 'Square matrix rows' })
  fireEvent.change(field, { target: { value: text } })
  expect(field).toHaveValue(text)
  const result = screen.getByTestId('matrix-inverse')
  expect(result).toBeVisible()
  const raw = result.textContent!
  const det = screen.getByTestId('matrix-det').textContent!
  if (result.getAttribute('role') === 'alert') {
    expect(document.querySelector('pre[data-testid="matrix-inverse"]')).toBeNull()
    return { raw, det, cells: null }
  }
  expect(result.tagName).toBe('PRE')
  const cells = raw.split('\n').map(row => {
    expect(row).toMatch(/^\[[^\[\]]+\]$/)
    return row.slice(1, -1).split(',').map(token => token.trim())
  })
  return { raw, det, cells }
}

it('accepts the rendered inverse as the next square matrix', () => {
  render(<App />)
  fireEvent.click(screen.getByRole('tab', { name: 'matrix' }))
  let previousInverse = ''
  const observations = cases.map(([name, input]) => {
    const first = enter(input)
    if (!first.cells) {
      expect(previousInverse).not.toBe('')
      expect(screen.queryByText((_, el) => el?.tagName === 'PRE' && el.textContent === previousInverse)).toBeNull()
      return { name, input, first }
    }
    const reused = first.cells.map(row => row.join(', ')).join('; ')
    const second = enter(reused)
    previousInverse = second.raw
    return { name, input, first, reused, second }
  })
  if (process.env.INVERSE_LEDGER) writeFileSync(process.env.INVERSE_LEDGER, JSON.stringify(observations))
  for (const { name, first, second } of observations) {
    if (name === 'small off-diagonal') {
      expect(Number(first.cells?.[0][1]) / 2e-13).toBeCloseTo(1, 14)
    }
    if (name === 'asymmetric pair') {
      expect(Number(first.cells?.[0][1])).toBeCloseTo(1 / 7, 14)
    }
    if (name === 'dependent rows') {
      expect(first.det).toBe('Determinant: 0')
      expect(first.raw).toMatch(/^No inverse:.*singular\.$/)
      expect(first.cells).toBeNull()
    } else {
      expect(first.cells, `${name}: initial inverse`).not.toBeNull()
      expect(second?.cells, `${name}: reused inverse`).toBeTruthy()
    }
  }
  const cycle = observations.at(-1)!
  expect(cycle.second?.cells?.map(row => row.map(Number))).toEqual([[0, -1e13, 0], [0, 0, 2e13], [4e13, 0, 0]])
})
