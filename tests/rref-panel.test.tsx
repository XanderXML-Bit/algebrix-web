import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import App from '../src/App'

// The reviewer's inputs, typed into Matrix → Transpose and RREF matrix rows (agents:t_60c657f8).
for (const [text, rows] of [
  ['1, 1, 0; 0, 1, 1e6', ['[1, 0, -1000000]', '[0, 1, 1000000]']],
  ['1, 1, 0; 0, 1, 1e16', ['[1, 0, -10000000000000000]', '[0, 1, 10000000000000000]']],
] as const) {
  it(`shows the RREF of ${text}`, () => {
    render(<App />)
    fireEvent.click(screen.getByRole('tab', { name: 'matrix' }))
    fireEvent.change(screen.getByRole('textbox', { name: /rref matrix rows/i }), { target: { value: text } })
    const output = screen.getByTestId('matrix-rref').textContent!.split('\n')
    expect(output).toHaveLength(2)
    output.forEach((row, i) => {
      const values = row.replace(/[[\]]/g, '').split(/\s*,\s*/).map(Number)
      const expected = rows[i].replace(/[[\]]/g, '').split(/\s*,\s*/).map(Number)
      expect(values).toEqual(expected)
    })
  })
}
