import { expect, it } from 'vitest'
import { rref } from '../src/lib/toolkits'
import fixtures from './fixtures/rref.json'

for (const { name, input, expected } of fixtures.cases) {
  for (const exponent of fixtures.exponents) {
    it(`${name} at 2^${exponent}`, () => {
      const actual = rref(input.map(row => row.map(x => x * 2 ** exponent)))
      expect(actual.map(row => row.length)).toEqual(expected.map(row => row.length))
      expected.forEach((row, i) => row.forEach((value, j) => {
        // A relative bound keeps tiny nonzero coefficients distinct from zero.
        expect(Math.abs(actual[i][j] - value)).toBeLessThanOrEqual(1e-13 * Math.abs(value))
      }))
    })
  }
}

it('treats nearly parallel rows as numerically dependent at every scale', () => {
  for (const exponent of fixtures.exponents) {
    const s = 2 ** exponent
    const result = rref([[s, s], [s, (1 + Number.EPSILON) * s]])
    expect(result[1]).toEqual([0, 0])
    expect(result[0][0]).toBe(1)
    expect(Math.abs(result[0][1] - 1)).toBeLessThanOrEqual(Number.EPSILON)
  }
})

// x + y = 0, y = c. A large right-hand side shrinks its row during normalization; the y pivot is
// untouched by elimination and must survive (agents:t_60c657f8 at 4f92b8a2).
for (const c of [1e6, 1e16]) {
  it(`keeps the y pivot when the right-hand side is ${c}`, () => {
    expect(rref([[1, 1, 0], [0, 1, c]])).toEqual([[1, 0, -c], [0, 1, c]])
  })
}

// Two identical rows plus 0, 1, 1 has rank two. Eliminating the duplicate row leaves a rounding
// residual in column two that must not become a third pivot (agents:t_cc349da3 at 51d00412).
it('keeps rank two when elimination cancels a duplicate row', () => {
  const result = rref([[11, 15, 0], [11, 15, 0], [0, 1, 1]])
  expect(result[0][0]).toBe(1)
  expect(result[0][1]).toBe(0)
  expect(Math.abs(result[0][2] + 15 / 11)).toBeLessThanOrEqual(1e-13)
  expect(result[1]).toEqual([0, 1, 1])
  expect(result[2]).toEqual([0, 0, 0])
})

// Control: changing only the second row's last entry gives a full-rank matrix.
it('keeps rank three when the second row differs only in its last entry', () => {
  expect(rref([[11, 15, 0], [11, 15, 1], [0, 1, 1]])).toEqual([[1, 0, 0], [0, 1, 0], [0, 0, 1]])
})
