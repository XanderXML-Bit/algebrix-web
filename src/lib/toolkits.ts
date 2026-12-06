import Decimal from 'decimal.js'
import { all, create } from 'mathjs'

const math = create(all, {})

export type Matrix = number[][]

function clean(value: number): number {
  const rounded = Number(value.toFixed(10))
  return Object.is(rounded, -0) ? 0 : rounded
}

function requireSquare(matrix: Matrix, what: string) {
  const rows = matrix.length
  const cols = matrix[0]?.length ?? 0
  if (rows !== cols) throw new Error(`${what} needs a square matrix; this one is ${rows}×${cols}.`)
}

/** The longest decimal a typed entry may use. A double's exact value needs at most 1074 places. */
const maxTypedPlaces = 1100

/**
 * The exact decimal for one entry. A typed token wins when it parses to the same Number, because
 * the token is what the user meant: 1e23 has no exact double. Without a usable token an integer
 * keeps its exact binary value (1000000000000000128 prints as 1000000000000000100).
 */
function exactEntry(value: number, token: string | undefined): Decimal {
  if (token !== undefined && Number(token) === value) {
    try {
      const typed = new Decimal(token.trim())
      // Refuse tokens a double cannot hold, such as 1e-400, so the scale stays bounded.
      if (typed.isZero() === (value === 0) && typed.decimalPlaces() <= maxTypedPlaces && typed.e <= 308) return typed
    } catch {
      // Decimal does not parse every token Number does; fall back to the parsed value.
    }
  }
  return new Decimal(Number.isInteger(value) ? BigInt(value).toString() : value)
}

/**
 * Exact determinant. Pass the typed tokens as `typed` (same shape as `matrix`) when the entries
 * came from text, so each entry is read as the decimal that was typed.
 */
export function determinant(matrix: Matrix, typed?: string[][]): number {
  requireSquare(matrix, 'The determinant')
  // Use exact integer fractions so Bareiss elimination tests pivots against exact zero.
  let totalPlaces = 0
  const integers = matrix.map((row, i) => {
    const decimals = row.map((value, j) => exactEntry(value, typed?.[i]?.[j]))
    const places = decimals.reduce((max, value) => Math.max(max, value.decimalPlaces()), 0)
    totalPlaces += places
    return decimals.map(value => math.fraction(BigInt(value.toFixed(places).replace('.', '')), 1n))
  })
  // Undo row scaling before converting the exact integer determinant to Number.
  const det = Number(`${math.det(integers)}e-${totalPlaces}`)
  return det === 0 ? 0 : det
}

export function inverse(matrix: Matrix, typed?: string[][]): Matrix {
  requireSquare(matrix, 'The inverse')
  // Singular, or singular to within floating-point error relative to the size of the rows.
  const rowScale = matrix.reduce((product, row) => product * Math.hypot(...row), 1)
  const det = determinant(matrix, typed)
  if (det === 0) throw new Error('No inverse: the determinant is 0, so the matrix is singular.')
  if (Math.abs(det) <= 1e-12 * rowScale) {
    throw new Error('No inverse: the determinant is too small for the size of the entries, so the matrix is numerically singular.')
  }
  try {
    // Fixed decimal rounding can erase every entry of a well-conditioned inverse.
    return math.inv(matrix) as Matrix
  } catch {
    throw new Error('No inverse: the matrix is singular.')
  }
}

export function transpose(matrix: Matrix): Matrix {
  return math.transpose(matrix) as Matrix
}

export function rref(input: Matrix): Matrix {
  // Normalize rows before elimination so the pivot test does not depend on their units.
  const matrix = input.map(row => {
    const max = row.reduce((m, x) => Math.max(m, Math.abs(x)), 0)
    if (max === 0) return row.slice()
    // Math.log2 can round a value just below a power of two up to its exponent.
    const scale = 2 ** Math.min(1023, Math.floor(Math.log2(max)))
    const divisor = max < scale ? scale / 2 : scale
    return row.map(x => x / divisor)
  })
  const rows = matrix.length
  const cols = matrix[0]?.length ?? 0
  const tolerance = Number.EPSILON * Math.max(rows, cols)
  // For each entry, the size of the terms that were combined to make it. Rounding error is
  // relative to these terms, so an entry is noise only when it is tiny next to them. A column
  // maximum is the wrong yardstick: a large entry elsewhere in a row shrinks the whole row
  // during normalization, and an untouched genuine pivot would then look like noise.
  const sizes = matrix.map(row => row.map(Math.abs))
  let r = 0
  for (let col = 0; col < cols && r < rows; col += 1) {
    // The largest entry that is not rounding noise.
    let pivot = -1
    for (let i = r; i < rows; i += 1) {
      const value = Math.abs(matrix[i][col])
      if (value > tolerance * sizes[i][col] && (pivot < 0 || value > Math.abs(matrix[pivot][col]))) pivot = i
    }
    if (pivot < 0) {
      for (let i = r; i < rows; i += 1) matrix[i][col] = 0
      continue
    }
    ;[matrix[r], matrix[pivot]] = [matrix[pivot], matrix[r]]
    ;[sizes[r], sizes[pivot]] = [sizes[pivot], sizes[r]]
    const divisor = matrix[r][col]
    matrix[r] = matrix[r].map(x => x / divisor)
    sizes[r] = sizes[r].map(x => x / Math.abs(divisor))
    for (let i = 0; i < rows; i += 1) {
      if (i === r || matrix[i][col] === 0) continue
      const factor = matrix[i][col]
      // The multiplier carries the rounding error of the terms that made it. When it is a
      // cancellation residual (a duplicate row), its size is that of those terms, not its value,
      // so whatever it carries into other columns stays recognizable as noise.
      const factorSize = Math.max(Math.abs(factor), sizes[i][col])
      matrix[i] = matrix[i].map((x, j) => x - factor * matrix[r][j])
      sizes[i] = sizes[i].map((x, j) => x + factorSize * sizes[r][j])
    }
    r += 1
  }
  // Round by significant digits. Decimal-place rounding erases small free coefficients.
  return matrix.map(row => row.map(x => Number.isInteger(x) ? x || 0 : Number(x.toPrecision(15))))
}

export function statsSummary(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b)
  const mean = clean(values.reduce((sum, value) => sum + value, 0) / values.length)
  const mid = Math.floor(sorted.length / 2)
  const median = sorted.length % 2 ? sorted[mid] : clean((sorted[mid - 1] + sorted[mid]) / 2)
  // Keep the mean offset separate so a large origin cannot round away its fractional part.
  const origin = values[0]
  const meanOffset = values.reduce((sum, value) => sum + (value - origin), 0) / values.length
  const squares = values.reduce((sum, value) => {
    const deviation = (value - origin) - meanOffset
    return sum + deviation ** 2
  }, 0)
  return {
    mean,
    median,
    min: sorted[0],
    max: sorted[sorted.length - 1],
    /** Population standard deviation (divides by n). */
    standardDeviation: clean(Math.sqrt(squares / values.length)),
    /** Sample standard deviation (divides by n - 1); null when n < 2. */
    sampleStandardDeviation: values.length > 1 ? clean(Math.sqrt(squares / (values.length - 1))) : null,
    count: values.length,
  }
}

export function linearRegression(x: number[], y: number[]) {
  if (x.length !== y.length || x.length < 2) throw new Error('Regression requires equal x/y arrays with at least two points.')
  const n = x.length
  // Average offsets so a large shared coordinate cannot round away their fractional mean.
  const x0 = x[0]
  const y0 = y[0]
  const meanDX = x.reduce((sum, value) => sum + (value - x0), 0) / n
  const meanDY = y.reduce((sum, value) => sum + (value - y0), 0) / n
  let xx = 0, xy = 0, yy = 0
  for (let i = 0; i < n; i++) {
    const dx = (x[i] - x0) - meanDX
    const dy = (y[i] - y0) - meanDY
    xx += dx * dx
    xy += dx * dy
    yy += dy * dy
  }
  if (xx === 0 || x.every(value => value === x0)) throw new Error('Regression needs at least two different x values.')
  if (y.every(value => value === y0)) return { slope: 0, intercept: clean(y0), r: null, r2: null }
  const slope = xy / xx
  // Combine the origin terms before adding the local intercept.
  const intercept = (y0 - slope * x0) + (meanDY - slope * meanDX)
  const r = yy === 0 ? null : xy / Math.sqrt(xx) / Math.sqrt(yy)
  return {
    slope: clean(slope), intercept: clean(intercept),
    r: r === null ? null : clean(r), r2: r === null ? null : clean(r * r),
  }
}

const lengthToMeters: Record<string, number> = { m: 1, km: 1000, cm: 0.01, mm: 0.001, ft: 0.3048, in: 0.0254, mi: 1609.344 }
const massToKg: Record<string, number> = { kg: 1, g: 0.001, lb: 0.45359237, oz: 0.028349523125 }

export function convertUnit(value: number | string, from: string, to: string): number {
  if (!Number.isFinite(Number(value))) throw new Error('Unit value must be numeric.')
  const a = from.toLowerCase()
  const b = to.toLowerCase()
  const token = new Decimal(value)
  // Retain the entered digits and leave guard digits for the conversion factors.
  const UnitDecimal = Decimal.clone({ precision: Math.max(token.precision(), token.e + 1) + 32 })
  const input = new UnitDecimal(token)
  let converted: Decimal
  if (a === b && (a === 'f' || a === 'c')) converted = input
  else if (a === 'f' && b === 'c') converted = input.minus(32).times(5).div(9)
  else if (a === 'c' && b === 'f') converted = input.times(9).div(5).plus(32)
  else if (a in lengthToMeters && b in lengthToMeters) converted = input.times(lengthToMeters[a]).div(lengthToMeters[b])
  else if (a in massToKg && b in massToKg) converted = input.times(massToKg[a]).div(massToKg[b])
  else throw new Error(`Unsupported conversion: ${from} to ${to}`)

  // Round decimal ties before converting back to a binary number for display.
  const rounded = converted.toDecimalPlaces(10, Decimal.ROUND_HALF_UP)
  return rounded.isZero() ? 0 : rounded.toNumber()
}

export function financeFutureValue({ pv, rate, periods, pmt = 0 }: { pv: number; rate: number; periods: number; pmt?: number }): number {
  if (rate === 0) return clean(pv + pmt * periods)

  const base = 1 + rate
  const logRate = Math.log1p(rate)
  const logGrowth = periods * logRate
  // Use the native power when the base round-trips, including at its overflow boundary.
  const growth = base - 1 === rate ? base ** periods : Math.exp(logGrowth)
  const compound = pv * growth

  // Near one, subtracting one from rounded growth can erase all the payments.
  if (Math.abs(logGrowth) < 0.5) {
    // Factor out periods so a fractional period survives even if logGrowth underflows.
    const slope = logGrowth === 0 ? 1 : Math.expm1(logGrowth) / logGrowth
    return clean(compound + pmt * (periods * (logRate / rate) * slope))
  }
  return clean(compound + pmt * ((growth - 1) / rate))
}
