import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import App from '../src/App'
import { transpose, type Matrix } from '../src/lib/toolkits'
import coordinates from './fixtures/transpose.csv?raw'

// Both arrangements come from hand-labelled coordinates, not the toolkit.
const cases = new Map<string, { input: Matrix; result: Matrix }>()
for (const line of coordinates.trim().split('\n').slice(1)) {
  const [shape, ...fields] = line.split(',')
  const [r, c, tr, tc, value] = fields.map(Number)
  const entry = cases.get(shape) ?? { input: [], result: [] }
  ;(entry.input[r] ??= [])[c] = value
  ;(entry.result[tr] ??= [])[tc] = value
  cases.set(shape, entry)
}

function openMatrix() {
  render(<App />)
  fireEvent.click(screen.getByRole('tab', { name: 'matrix' }))
  return screen.getByRole('textbox', { name: /rref matrix rows/i }) as HTMLInputElement
}

function readTranspose(expected: Matrix) {
  const output = screen.queryByTestId('matrix-transpose')
  expect(output, 'visible transposed rows').toBeInTheDocument()
  expect(output).toBeVisible()
  const text = output!.textContent!
  const rows = text.split(';')
  expect(rows).toHaveLength(expected.length)
  rows.forEach((row, r) => {
    const tokens = row.trim().split(/\s*,\s*/)
    expect(tokens).toHaveLength(expected[r].length)
    tokens.forEach((token, c) => {
      expect(token).toMatch(/^[+-]?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i)
      const value = expected[r][c]
      if (value === 0) expect(Number(token)).toBe(0)
      else expect(Math.abs(Number(token) / value - 1)).toBeLessThanOrEqual(1e-10)
    })
  })
  return text
}

for (const [shape, { input, result }] of cases) {
  it(`preserves exact coordinates: ${shape}`, () => {
    const original = input.map(row => [...row])
    input.forEach(row => Object.freeze(row))
    Object.freeze(input)
    const moved = transpose(input)
    expect(moved).toStrictEqual(result)
    expect(transpose(moved)).toStrictEqual(original)
    expect(input).toStrictEqual(original)
  })

  it(`reads and reenters displayed rows: ${shape}`, async ({ annotate }) => {
    const user = userEvent.setup()
    const field = openMatrix()
    const text = input.map(row => row.join(' ')).join('; ')
    fireEvent.change(field, { target: { value: text } })
    const shown = readTranspose(result)
    expect(field).toHaveValue(text)
    field.focus()
    field.select()
    await user.paste(shown)
    expect(field).toHaveValue(shown)
    const restored = readTranspose(input)
    await annotate(`input: ${text}\ntransposed: ${shown}\nafter paste: ${restored}`)
  })
}

it('clears stale transpose on invalid rows and recovers without changing square results', () => {
  const field = openMatrix()
  fireEvent.change(screen.getByLabelText(/square matrix rows/i), { target: { value: '1e-6,0;0,1e-6' } })
  fireEvent.change(field, { target: { value: '7, 8' } })
  readTranspose([[7], [8]])
  for (const [text, message] of [['1,2;3', /same number/i], ['1,x', /not a number/i]] as const) {
    fireEvent.change(field, { target: { value: text } })
    expect(screen.queryByTestId('matrix-transpose')).not.toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent(message)
    expect(field).toHaveValue(text)
  }
  fireEvent.change(field, { target: { value: '0; -2' } })
  expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  readTranspose([[0, -2]])
  expect(screen.getByTestId('matrix-det')).toHaveTextContent('Determinant: 1E-12')
  expect(screen.getByTestId('matrix-inverse').textContent).toBe('[1000000, 0]\n[0, 1000000]')
})
