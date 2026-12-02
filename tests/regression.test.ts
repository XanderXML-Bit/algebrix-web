import { expect, it } from 'vitest'
import { linearRegression } from '../src/lib/toolkits'
import cases from './fixtures/regression.json'

// The public result rounds each field to ten decimal places.
const absoluteTolerance = 5.1e-11
const fields = ['slope', 'intercept', 'r', 'r2'] as const

function expectFit(actual: ReturnType<typeof linearRegression>, expected: typeof actual) {
  expect(Object.keys(actual).sort()).toEqual([...fields].sort())
  for (const field of fields) {
    const value = expected[field]
    const received = actual[field]
    if (value === null || received === null) expect(received, field).toBe(value)
    else expect(Math.abs(received - value), `${field}: expected ${value}, received ${received}`).toBeLessThanOrEqual(absoluteTolerance)
  }
}

it.each(cases)('fits $name', ({ x, y, expected }) => {
  if (expected === null) {
    expect(() => linearRegression(x, y)).toThrow('Regression needs at least two different x values.')
  } else {
    expectFit(linearRegression(x, y), expected)
  }
})

it('preserves a noisy fit when reversing pairs and flips its direction when negating y', () => {
  const { x, y } = cases.find(row => row.name === 'noisy negative')!
  const fit = linearRegression(x, y)
  expectFit(linearRegression([...x].reverse(), [...y].reverse()), fit)
  expect(fit.r).not.toBeNull()
  expectFit(linearRegression(x, y.map(value => -value)), {
    slope: -fit.slope, intercept: -fit.intercept, r: -fit.r!, r2: fit.r2,
  })
})
