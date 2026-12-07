import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it } from 'vitest'
import App from '../src/App'

// The reviewer's inputs, typed into Matrix → Transpose and RREF matrix rows (agents:t_60c657f8).
for (const [text, rows] of [
  ['1, 1, 0; 0, 1, 1e6', ['[1, 0, -1000000]', '[0, 1, 1000000]']],
  ['1, 1, 0; 0, 1, 1e16', ['[1, 0, -10000000000000000]', '[0, 1, 10000000000000000]']],
  // A duplicate row leaves rank two (agents:t_cc349da3 at 51d00412); main shows -15/11 to 10 places.
  ['11, 15, 0; 11, 15, 0; 0, 1, 1', ['[1, 0, -1.3636363636]', '[0, 1, 1]', '[0, 0, 0]']],
  // Control: changing only the second row's last entry keeps full rank.
  ['11, 15, 0; 11, 15, 1; 0, 1, 1', ['[1, 0, 0]', '[0, 1, 0]', '[0, 0, 1]']],
  // The reviewer's six-row staircase has determinant 10 and full rank (agents:t_96b6d38a at 42fd7cd3).
  ['10,10,10,10,10,10; 10,11,10,10,10,10; 10,11,11,10,10,10; 10,11,11,11,10,10; 10,11,11,11,11,10; 10,11,11,11,11,11',
    ['[1, 0, 0, 0, 0, 0]', '[0, 1, 0, 0, 0, 0]', '[0, 0, 1, 0, 0, 0]', '[0, 0, 0, 1, 0, 0]', '[0, 0, 0, 0, 1, 0]', '[0, 0, 0, 0, 0, 1]']],
] as const) {
  it(`shows the RREF of ${text}`, () => {
    render(<App />)
    fireEvent.click(screen.getByRole('tab', { name: 'matrix' }))
    fireEvent.change(screen.getByRole('textbox', { name: /rref matrix rows/i }), { target: { value: text } })
    const output = screen.getByTestId('matrix-rref').textContent!.split('\n')
    expect(output).toHaveLength(rows.length)
    output.forEach((row, i) => {
      const values = row.replace(/[[\]]/g, '').split(/\s*,\s*/).map(Number)
      const expected = rows[i].replace(/[[\]]/g, '').split(/\s*,\s*/).map(Number)
      expect(values).toEqual(expected)
    })
  })
}
