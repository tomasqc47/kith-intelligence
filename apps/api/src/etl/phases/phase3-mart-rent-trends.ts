// etl/phases/phase3-mart-rent-trends.ts
// Computes linear regression over billing history per asset per lease.
// Reads from dashboard.fact_rent_billings (already clean).
// Writes to dashboard.mart_rent_trends.
import type { DbClient } from '../utils/types.js'
import { createLogger } from '../utils/logger.js'
import {
  linearRegression,
  projectRent,
  slopeToDirection,
} from '../utils/types.js'

const log = createLogger('Phase3')

export async function runPhase3(db: DbClient): Promise<Record<string, number>> {
  log.info('=== Phase 3: Mart Rent Trends ===')

  const billings: {
    assetId:      bigint
    leaseId:      bigint
    tenantId:     bigint
    contractCode: string | null
    billingMonth: Date
    amountPaid:   number
    amountDue:    number
  }[] = await (db as any).$queryRawUnsafe(`
    SELECT
      asset_id      AS "assetId",
      lease_id      AS "leaseId",
      tenant_id     AS "tenantId",
      contract_code AS "contractCode",
      billing_month AS "billingMonth",
      amount_paid::float AS "amountPaid",
      amount_due::float  AS "amountDue"
    FROM dashboard.fact_rent_billings
    ORDER BY asset_id, lease_id, billing_month ASC
  `)

  const groups = new Map<string, typeof billings>()
  for (const row of billings) {
    const key = `${row.assetId}:${row.leaseId}`
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(row)
  }

  let count = 0

  for (const [, rows] of groups) {
const historicalRows = rows.filter(r => 
  r.billingMonth <= new Date() && r.amountPaid + r.amountDue > 0
)
    if (historicalRows.length <= 6) {
      log.info(`Skipping lease ${rows[0].leaseId}: only ${historicalRows.length} months of historical data.`)
      continue
    }

    const first = historicalRows[0]
    const last  = historicalRows[historicalRows.length - 1]

    const ys   = historicalRows.map(r => r.amountPaid)

    const { slope, intercept, rSquared } = linearRegression(ys)
    const direction    = slopeToDirection(slope)
    const projected12m = projectRent(intercept, slope, ys.length, 12)

    const totalPaid      = ys.reduce((a, b) => a + b, 0)
    const avgMonthlyPaid = totalPaid / historicalRows.length

    const totalLost = historicalRows
      .filter(r => r.amountDue > 0)
      .reduce((a, r) => a + r.amountDue, 0)
    const avgMonthlyDue = totalLost / historicalRows.length

    const data = {
      assetId:            first.assetId,
      leaseId:            first.leaseId,
      tenantId:           first.tenantId,
      contractCode:       first.contractCode,
      firstBillingMonth:  first.billingMonth,
      lastBillingMonth:   last.billingMonth,
      billingMonthsCount: historicalRows.length,
      slopeEurPerMonth:   slope,
      interceptEur:       intercept,
      rSquared,
      direction,
      projectedRent12m:   projected12m,
      avgMonthlyPaid,
      avgMonthlyDue,
      totalPaidAllTime:   totalPaid,
      totalLostAllTime:   Math.max(0, totalLost),
    }

    await (db as any).martRentTrend.upsert({
      where:  { assetId_leaseId: { assetId: first.assetId, leaseId: first.leaseId } },
      create: data,
      update: {
        ...data,
        assetId: undefined,
        leaseId: undefined,
      },
    })

    count++
  }

  log.info(`mart_rent_trends: ${count} rows upserted`)
  log.info('=== Phase 3 complete ===')
  return { mart_rent_trends: count }
}
























































