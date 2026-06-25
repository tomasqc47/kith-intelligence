// etl/utils/types.ts
// Shared types used across all ETL phases.

export interface EtlRowCounts {
  dim_dates:                    number
  dim_assets:                   number
  dim_tenants:                  number
  dim_developments:             number
  dim_cost_centers:             number
  dim_condominiums:             number
  fact_rent_billings:           number
  fact_condo_payments:          number
  fact_asset_monthly_costs:     number
  fact_asset_monthly_snapshots: number
  mart_rent_trends:             number
  mart_vacancy_periods:         number
  mart_lease_expiry:            number
  mart_asset_scores:            number
  mart_asset_tenant_history:    number
  mart_asset_value_history:     number
  mart_total_return:            number
  mart_amenity_impact:          number
}

export function emptyRowCounts(): EtlRowCounts {
  return {
    dim_dates:                    0,
    dim_assets:                   0,
    dim_tenants:                  0,
    dim_developments:             0,
    dim_cost_centers:             0,
    dim_condominiums:             0,
    fact_rent_billings:           0,
    fact_condo_payments:          0,
    fact_asset_monthly_costs:     0,
    fact_asset_monthly_snapshots: 0,
    mart_rent_trends:             0,
    mart_vacancy_periods:         0,
    mart_lease_expiry:            0,
    mart_asset_scores:            0,
    mart_asset_tenant_history:    0,
    mart_asset_value_history:     0,
    mart_total_return:            0,
    mart_amenity_impact:          0,
  }
}

// Reference value fallback chain: sellingPrice ?? appraisalValue ?? bookValue
export function resolveReferenceValue(
  sellingPrice:   number | null | undefined,
  appraisalValue: number | null | undefined,
  bookValue:      number | null | undefined,
): number | null {
  return sellingPrice ?? appraisalValue ?? bookValue ?? null
}

// Energy class string → numeric rank (lower = better)
export function energyClassToNumeric(cls: string | null | undefined): number | null {
  const map: Record<string, number> = {
    A_PLUS: 1,
    A:      2,
    B:      3,
    B_MINUS: 4,
    C:      5,
    D:      6,
    E:      7,
    F:      8,
    G:      9,
  }
  return cls ? (map[cls] ?? null) : null
}

// Clamp a number between min and max
export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max)
}

// Compute months between two dates (floor)
export function monthsBetween(start: Date, end: Date): number {
  const years  = end.getUTCFullYear() - start.getUTCFullYear()
  const months = end.getUTCMonth()    - start.getUTCMonth()
  return Math.max(0, years * 12 + months)
}
// YYYYMM integer from a Date
export function toDateId(date: Date): number {
  return date.getFullYear() * 100 + (date.getMonth() + 1)
}

// First day of the month for a given Date
export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

// Linear regression: returns { slope, intercept, rSquared }
// xs = [0, 1, 2, ...], ys = amount_paid per month
export function linearRegression(ys: number[]): {
  slope:     number
  intercept: number
  rSquared:  number
} {
  const n = ys.length
  if (n < 2) return { slope: 0, intercept: ys[0] ?? 0, rSquared: 0 }

  const xs = ys.map((_, i) => i)
  const sumX  = xs.reduce((a, x) => a + x, 0)
  const sumY  = ys.reduce((a, y) => a + y, 0)
  const sumXY = xs.reduce((a, x, i) => a + x * ys[i], 0)
  const sumX2 = xs.reduce((a, x) => a + x * x, 0)
  const meanY = sumY / n

  const slope     = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX ** 2)
  const intercept = (sumY - slope * sumX) / n

  // R²
  const ssTot = ys.reduce((a, y) => a + (y - meanY) ** 2, 0)
  const ssRes = ys.reduce((a, y, i) => a + (y - (intercept + slope * i)) ** 2, 0)
  const rSquared = ssTot === 0 ? 1 : 1 - ssRes / ssTot

  return { slope, intercept, rSquared }
}

// Project next N months of rent from a regression result
export function projectRent(
  intercept: number,
  slope:     number,
  nHistory:  number,
  nFuture:   number,
): number {
  let total = 0
  for (let i = 1; i <= nFuture; i++) {
    total += Math.max(0, intercept + slope * (nHistory + i))
  }
  return total
}

// CAGR: (endValue / startValue) ^ (1 / years) - 1
export function cagr(startValue: number, endValue: number, years: number): number | null {
  if (startValue <= 0 || years <= 0) return null
  return (endValue / startValue) ** (1 / years) - 1
}

// Trend direction from slope
export function slopeToDirection(slope: number, threshold = 2.0): 'UP' | 'FLAT' | 'DOWN' {
  if (slope > threshold)  return 'UP'
  if (slope < -threshold) return 'DOWN'
  return 'FLAT'
}

export interface DbClient {
  $executeRawUnsafe(query: string, ...values: any[]): Promise<number>
  $on(event: string, listener: (e: any) => void): void
  $disconnect(): Promise<void>
  [model: string]: any
}