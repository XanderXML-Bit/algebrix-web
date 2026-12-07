import { expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import App from '../src/App'
import { inverse, type Matrix } from '../src/lib/toolkits'
import cases from './fixtures/inverse.json'

// Check A * B against identity, not B against an absolute tolerance near zero.
const identityTolerance = 1e-12

function identityError(a: Matrix, b: Matrix): number {
  expect(b).toHaveLength(a.length)
  for (const row of b) {
    expect(row).toHaveLength(a.length)
    expect(row.every(Number.isFinite)).toBe(true)
  }
  return Math.max(...a.flatMap((row, i) => row.map((_, j) => {
    const product = row.reduce((sum, value, k) => sum + value * b[k][j], 0)
    return Math.abs(product - Number(i === j))
  })))
}

function enterSquareField(matrix: Matrix) {
  render(<App />)
  fireEvent.click(screen.getByRole('tab', { name: 'matrix' }))
  fireEvent.change(screen.getByLabelText(/square matrix rows/i), {
    target: { value: matrix.map(row => row.join(', ')).join('; ') },
  })
}

for (const { name, matrix } of cases) {
  it(`numeric inverse: ${name}`, async ({ annotate }) => {
    const result = inverse(matrix)
    const error = identityError(matrix, result)
    await annotate(`returned ${JSON.stringify(result)}, max identity error ${error}`)
    expect(error).toBeLessThanOrEqual(identityTolerance)
  })

  it(`displayed inverse: ${name}`, async ({ annotate }) => {
    enterSquareField(matrix)
    const output = screen.getByTestId('matrix-inverse')
    expect(output).toBeVisible()
    const rows = output.textContent!.trim().split('\n')
    const error = identityError(matrix, rows.map(row => JSON.parse(row)))
    await annotate(`displayed ${rows.join('; ')}, max identity error ${error}`)
    expect(error).toBeLessThanOrEqual(identityTolerance)
  })
}

it('refuses a singular matrix', () => {
  const matrix = [[1, 2], [2, 4]]
  expect(() => inverse(matrix)).toThrow(/singular/)
  enterSquareField(matrix)
  expect(screen.getByTestId('matrix-inverse')).toHaveAttribute('role', 'alert')
  expect(screen.getByTestId('matrix-inverse')).toHaveTextContent(/no inverse/i)
})

it('does not call a nonzero determinant 0 when refusing a near-singular inverse', () => {
  render(<App />)
  fireEvent.click(screen.getByRole('tab', { name: 'matrix' }))
  fireEvent.change(screen.getByLabelText(/square matrix rows/i), {
    target: { value: '1000000000000000128, 0.125; 1000000000000000000, 0.125' },
  })
  expect(screen.getByTestId('matrix-det')).toHaveTextContent('Determinant: 16')
  const refusal = screen.getByTestId('matrix-inverse')
  expect(refusal).toHaveAttribute('role', 'alert')
  expect(refusal.textContent).toMatch(/^No inverse: .*numerically singular\.$/)
  expect(refusal.textContent).not.toMatch(/determinant is 0/)
})

it('says the determinant is 0 when typed proportional rows are exactly singular', () => {
  render(<App />)
  fireEvent.click(screen.getByRole('tab', { name: 'matrix' }))
  fireEvent.change(screen.getByLabelText(/square matrix rows/i), { target: { value: '1e23, 1; 3e23, 3' } })
  expect(screen.getByTestId('matrix-det')).toHaveTextContent('Determinant: 0')
  expect(screen.getByTestId('matrix-inverse')).toHaveTextContent('No inverse: the determinant is 0, so the matrix is singular.')
})

it('refuses a non-square matrix', () => {
  const matrix = [[1, 2, 3], [4, 5, 6]]
  expect(() => inverse(matrix)).toThrow(/square matrix/)
  enterSquareField(matrix)
  expect(screen.getByTestId('matrix-det')).toHaveTextContent(/needs a square matrix/)
  expect(screen.queryByTestId('matrix-inverse')).toBeNull()
})
