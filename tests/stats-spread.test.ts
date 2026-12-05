import { expect, it } from 'vitest'
import { statsSummary } from '../src/lib/toolkits'
import vectors from './fixtures/stats-spread.json'

const absoluteTolerance = 5.1e-11
const relativeTolerance = 8 * Number.EPSILON

function expectSpread(actual: number, expected: number, label: string) {
  const tolerance = Math.max(absoluteTolerance, relativeTolerance * Math.abs(expected))
  expect.soft(Math.abs(actual - expected), `${label}: expected ${expected}, received ${actual}`).toBeLessThanOrEqual(tolerance)
}

it.each(vectors)('calculates spread for $name', ({ input, population, sample }) => {
  const summary = statsSummary(input.map(Number))
  expectSpread(summary.standardDeviation, population, 'Population SD')
  if (sample === null || summary.sampleStandardDeviation === null) {
    expect(summary.sampleStandardDeviation).toBe(sample)
  } else {
    expectSpread(summary.sampleStandardDeviation, sample, 'Sample SD')
  }
})
