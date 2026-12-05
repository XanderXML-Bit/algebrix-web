import { fireEvent, render, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import App from '../src/App'

function open(name: string) {
  fireEvent.click(screen.getByRole('tab', { name }))
  return within(screen.getByRole('tabpanel', { name }))
}

function enter(field: HTMLElement, value: string) {
  fireEvent.change(field, { target: { value } })
}

function inverseCells(text: string) {
  return text.split('\n').map(row => {
    expect(row).toMatch(/^\[[^\[\]]+\]$/)
    return row.slice(1, -1).split(',').map(cell => cell.trim())
  })
}

it('keeps Units, Finance, Matrix, and Stats results correct in one App mount', async ({ annotate }) => {
  render(<App />)
  const finance = open('finance')
  expect(finance.getByRole('heading', { name: 'Finance + units' })).toBeVisible()
  enter(finance.getByRole('combobox', { name: 'From unit' }), 'mm')
  enter(finance.getByRole('combobox', { name: 'To unit' }), 'm')
  enter(finance.getByRole('spinbutton', { name: 'Unit value' }), '0.00000015')
  const midpoint = finance.getByTestId('unit-result').textContent
  await annotate(`Initial Units: ${midpoint}`)

  for (const [label, value] of [
    ['Present value', '0'], ['Rate percent', '1e-16'], ['Periods', '100000'], ['Payment', '100000000'],
  ]) enter(finance.getByRole('spinbutton', { name: label }), value)
  const payment = finance.getByTestId('future-value').textContent
  expect(payment).toBe('Future value: $10,000,000,000,000.50 (payments at the end of each period)')
  expect(finance.getByTestId('unit-result').textContent).toBe(midpoint)
  await annotate(payment!)

  const matrix = open('matrix')
  const square = matrix.getByRole('textbox', { name: 'Square matrix rows' })
  const original = [[0, -1e13, 0], [0, 0, 2e13], [4e13, 0, 0]]
  enter(square, original.map(row => row.join(', ')).join('; '))
  expect(matrix.getByText('Inverse', { exact: true })).toBeVisible()
  expect(matrix.getByTestId('matrix-det').textContent).toBe('Determinant: -8,000,000,000,000,000,000,000,000,000,000,000,000,000')
  const pasted = inverseCells(matrix.getByTestId('matrix-inverse').textContent!)
  const input = pasted.map(row => row.join(', ')).join('; ')
  const product = original.map(row => row.map((_, j) =>
    row.reduce((sum, cell, k) => sum + cell * Number(pasted[k][j]), 0)))
  expect(product).toEqual([[1, 0, 0], [0, 1, 0], [0, 0, 1]])
  enter(square, input)
  expect(square).toHaveValue(input)
  expect(matrix.getByTestId('matrix-det').textContent).toBe('Determinant: -1.25E-40')
  expect(inverseCells(matrix.getByTestId('matrix-inverse').textContent!).map(row => row.map(Number))).toEqual(original)
  await annotate(`Matrix reuse passed: ${input} | ${JSON.stringify(product)} | Determinant: -1.25E-40`)

  const rectangle = matrix.getByRole('textbox', { name: 'Transpose and RREF matrix rows' })
  enter(rectangle, '-7 4e-13 12.3456789012345; -5e-12 0 6')
  expect(matrix.getByText('Transposed rows', { exact: true })).toBeVisible()
  const transposed = matrix.getByTestId('matrix-transpose').textContent
  expect(transposed).toBe('-7, -5e-12; 4e-13, 0; 12.3456789012345, 6')
  expect(matrix.getByTestId('matrix-det').textContent).toBe('Determinant: -1.25E-40')
  await annotate(`Transposed rows: ${transposed}`)
  enter(rectangle, '1e-14, 2e-14; 3e-14, 4e-14')
  expect(matrix.getByText('RREF', { exact: true })).toBeVisible()
  expect(matrix.getByTestId('matrix-rref').textContent).toBe('[1, 0]\n[0, 1]')
  enter(square, '2e-8, -1e-8, 3e-8; 0, 4e-8, 5e-8; 0, 0, -6e-8')
  expect(matrix.getByTestId('matrix-det').textContent).toBe('Determinant: -4.8E-23')
  await annotate('Tiny determinant: -4.8E-23')

  const returned = open('finance')
  expect(returned.getByTestId('unit-result').textContent).toBe(midpoint)
  expect(returned.getByTestId('future-value').textContent).toBe(payment)
  enter(returned.getByRole('combobox', { name: 'From unit' }), 'c')
  enter(returned.getByRole('combobox', { name: 'To unit' }), 'f')
  enter(returned.getByRole('spinbutton', { name: 'Unit value' }), '-40')
  expect(returned.getByTestId('unit-result').textContent).toBe('Unit result: -40 °F')
  enter(returned.getByRole('combobox', { name: 'From unit' }), 'f')
  enter(returned.getByRole('combobox', { name: 'To unit' }), 'c')
  expect(returned.getByTestId('unit-result').textContent).toBe('Unit result: -40 °C')
  await annotate('Returned Units: -40 °F, then -40 °C')

  const stats = open('stats')
  enter(stats.getByLabelText('Data values'), '4503599627370496, 4503599627370497')
  expect(stats.getByTestId('stats-mean')).toHaveTextContent(/population σ 0\.5 · sample s 0\.7071067812 · n=2$/)
  enter(stats.getByLabelText('Regression x values'), '1, 2, 3, 4')
  enter(stats.getByLabelText('Regression y values'), '9, 4, 6, 1')
  const fit = stats.getByTestId('regression-slope').textContent
  expect(fit).toBe('Regression slope -2.2 · intercept 10.5 · r² 0.7117647059')
  await annotate(fit!)
  // Check the captured midpoint last so the rollback can exercise the same Matrix path.
  expect(midpoint, 'Units midpoint').toBe('Unit result: 0.0000000002 m')
})
