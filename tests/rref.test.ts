import { expect, it } from 'vitest'
import { rref } from '../src/lib/toolkits'

// Row reduction is unchanged from main (Premier ruling agents:t_07b850f3, option 2). These cases
// pin what main's rref() gets right; its known limits are in the PR body.
const scales = [1, 2 ** 48, 2 ** 600]

for (const [name, input, expected] of [
  ['full rank', [[1, 2], [3, 4]], [[1, 0], [0, 1]]],
  ['internal zero column', [[3, 0, 1, 2], [7, 0, 2, 5], [10, 0, 3, 7]], [[1, 0, 0, 1], [0, 0, 1, -1], [0, 0, 0, 0]]],
  ['all zero', [[0, 0], [0, 0]], [[0, 0], [0, 0]]],
] as const) {
  for (const scale of scales) {
    it(`${name} at scale ${scale}`, () => {
      const actual = rref(input.map(row => row.map(x => x * scale)))
      expect(actual).toEqual(expected)
    })
  }
}

// x + y = 0, y = c: the y pivot survives a large right-hand side (agents:t_60c657f8 at 4f92b8a2).
for (const c of [1e6, 1e16]) {
  it(`keeps the y pivot when the right-hand side is ${c}`, () => {
    expect(rref([[1, 1, 0], [0, 1, c]])).toEqual([[1, 0, -c], [0, 1, c]])
  })
}

// Two identical rows plus 0, 1, 1 has rank two (agents:t_cc349da3 at 51d00412). main rounds the
// reduced entries to 10 decimal places.
it('keeps rank two when elimination cancels a duplicate row', () => {
  const result = rref([[11, 15, 0], [11, 15, 0], [0, 1, 1]])
  expect(result[0][0]).toBe(1)
  expect(result[0][1]).toBe(0)
  expect(Math.abs(result[0][2] + 15 / 11)).toBeLessThanOrEqual(1e-10)
  expect(result[1]).toEqual([0, 1, 1])
  expect(result[2]).toEqual([0, 0, 0])
})

// Control: changing only the second row's last entry gives a full-rank matrix.
it('keeps rank three when the second row differs only in its last entry', () => {
  expect(rref([[11, 15, 0], [11, 15, 1], [0, 1, 1]])).toEqual([[1, 0, 0], [0, 1, 0], [0, 0, 1]])
})

// The reviewer's staircase matrices have full rank; 42fd7cd3 showed one rank short
// (agents:t_96b6d38a). Row i raises columns 2..i by one over a row of k.
for (const [size, k] of [[3, 100000000], [4, 10000], [5, 100], [6, 10], [7, 10]] as const) {
  it(`keeps full rank for the ${size}-row staircase over ${k}`, () => {
    const input = Array.from({ length: size }, (_, i) => Array.from({ length: size }, (_, j) => k + (j >= 1 && j <= i ? 1 : 0)))
    const identity = Array.from({ length: size }, (_, i) => Array.from({ length: size }, (_, j) => (i === j ? 1 : 0)))
    expect(rref(input)).toEqual(identity)
  })
}
