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

  // Fetch all billing rows grouped by asset + lease, ordered by month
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

  // Group by assetId + leaseId
  const groups = new Map<string, typeof billings>()
  for (const row of billings) {
    const key = `${row.assetId}:${row.leaseId}`
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key)!.push(row)
  }

  let count = 0
  for (const [, rows] of groups) {
     if (rows.length <= 6) {
      log.info(`Skipping lease ${rows[0].leaseId}: only ${rows.length} months of data.`)
      continue 
    }
    const first = rows[0]
    const last  = rows[rows.length - 1]
    const ys    = rows.map(r => r.amountPaid)
    const dues  = rows.map(r => r.amountDue)

    const { slope, intercept, rSquared } = linearRegression(dues)
    const direction     = slopeToDirection(slope)
    const projected12m  = projectRent(intercept, slope, ys.length, 12)
    const avgMonthlyPaid = ys.reduce((a, b) => a + b, 0) / ys.length
    const avgMonthlyDue  = dues.reduce((a, b) => a + b, 0) / dues.length
    const totalPaid      = ys.reduce((a, b) => a + b, 0)
    const totalLost      = dues.reduce((a, b) => a + b, 0) - totalPaid

    const data = {
      assetId:           first.assetId,
      leaseId:           first.leaseId,
      tenantId:          first.tenantId,
      contractCode:      first.contractCode,
      firstBillingMonth: first.billingMonth,
      lastBillingMonth:  last.billingMonth,
      billingMonthsCount: rows.length,
      slopeEurPerMonth:  slope,
      interceptEur:      intercept,
      rSquared,
      direction,
      projectedRent12m:  projected12m,
      avgMonthlyPaid,
      avgMonthlyDue,
      totalPaidAllTime:  totalPaid,
      totalLostAllTime:  Math.max(0, totalLost),
    }

    await (db as any).martRentTrend.upsert({
      where:  { assetId_leaseId: { assetId: first.assetId, leaseId: first.leaseId } },
      create: data,
      update: {
        ...data,
        // Don't overwrite assetId/leaseId on update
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