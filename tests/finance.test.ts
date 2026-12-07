import { expect, it } from 'vitest'
import { financeFutureValue } from '../src/lib/toolkits'
import cases from './fixtures/finance.json'

it.each(cases)('$name', ({ args, expected }) => {
  const reference = Number(expected)
  const value = financeFutureValue(args)
  // The module rounds to ten decimal places. Allow binary64 rounding on large balances.
  expect(Math.abs(value - reference), `got ${value}, expected ${expected}`)
    .toBeLessThanOrEqual(Math.max(1e-10, 2 * Number.EPSILON * Math.abs(reference)))
})
