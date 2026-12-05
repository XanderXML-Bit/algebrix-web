import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import App from '../src/App'
import { determinant } from '../src/lib/toolkits'
import cases from './fixtures/determinant.json'

function enterMatrix(input: string) {
  render(<App />)
  fireEvent.click(screen.getByRole('tab', { name: 'matrix' }))
  fireEvent.change(screen.getByLabelText(/square matrix rows/i), { target: { value: input } })
  return screen.getByTestId('matrix-det')
}

function checkValue(actual: number, expected: number, tolerance: number) {
  if (expected === 0) expect(actual).toBe(0)
  else expect(Math.abs((actual - expected) / expected)).toBeLessThanOrEqual(tolerance)
}

it.for(cases)('numeric determinant: $name', async ({ input, exact, expected }, { annotate }) => {
  const actual = determinant(input.split(';').map(row => row.split(',').map(Number)))
  await annotate(`exact ${exact}; returned ${actual}`)
  checkValue(actual, expected, 1e-12)
})

it.for(cases)('displayed determinant: $name', async ({ name, input, exact, expected }, { annotate }) => {
  const output = enterMatrix(input)
  expect(output).toBeVisible()
  const text = output.textContent!
  const inverse = screen.getByTestId('matrix-inverse').textContent
  await annotate(`exact ${exact}; ${text}; inverse ${inverse}`)
  if (name === 'scaled identity') expect(inverse).toBe('[1000000, 0]\n[0, 1000000]')
  if (expected === 0) expect(text).toBe('Determinant: 0')
  // Validate the whole displayed number, not a prefix or an empty string.
  const match = /^Determinant: (-?\d+(?:\.\d+)?(?:e[+-]?\d+)?)$/i.exec(text)
  expect(match).not.toBeNull()
  checkValue(Number(match![1]), expected, 1e-11)
})

it('rejects nonsquare input without leaving a numeric result', () => {
  const error = 'The determinant needs a square matrix; this one is 2×3.'
  expect(() => determinant([[1, 2, 3], [4, 5, 6]])).toThrow(error)
  const output = enterMatrix('1, 2, 3; 4, 5, 6')
  expect(output).toHaveAttribute('role', 'alert')
  expect(output.textContent).toBe(error)
  expect(screen.queryByTestId('matrix-inverse')).toBeNull()
})
