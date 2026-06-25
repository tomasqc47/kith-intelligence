// etl/phases/phase5-mart-returns.ts
// Computes:
//   5a. mart_asset_tenant_history  — aggregated per lease per asset
//   5b. mart_asset_value_history   — CAGR from appraisal history
//   5c. mart_total_return          — income yield + capital appreciation
//   5d. mart_amenity_impact        — rent/m² delta per amenity flag


import type { DbClient } from '../utils/types.js'
import { createLogger } from '../utils/logger.js'

import { cagr, resolveReferenceValue } from '../utils/types.js'

const log = createLogger('Phase5')

// ─── 5a. mart_asset_tenant_history ───────────────────────────────────────────

export async function computeAssetTenantHistory(db: DbClient): Promise<number> {
  log.info('Computing mart_asset_tenant_history...')

  const rows: {
    assetId:          bigint
    tenantId:         bigint
    leaseId:          bigint
    contractCode:     string | null
    leaseStart:       Date
    leaseEnd:         Date | null
    termType:         string
    totalBilled:      number
    totalPaid:        number
    totalAmountPaid:  number
    totalAmountLost:  number
    avgPaid:          number
    firstRent:        number
    lastRent:         number
  }[] = await (db as any).$queryRawUnsafe(`
    SELECT
      asset_id        AS "assetId",
      tenant_id       AS "tenantId",
      lease_id        AS "leaseId",
      contract_code   AS "contractCode",
      lease_start     AS "leaseStart",
      lease_end       AS "leaseEnd",
      lease_term_type AS "termType",
      COUNT(*)::int                                                    AS "totalBilled",
      COUNT(*) FILTER (WHERE status = 'PAID')::int                    AS "totalPaid",
      SUM(amount_paid)::float                                         AS "totalAmountPaid",
      SUM(amount_due)::float                                          AS "totalAmountLost",
      AVG(amount_paid) FILTER (WHERE status = 'PAID')::float          AS "avgPaid",
      MIN(first_rent)::float                                          AS "firstRent",
      MIN(last_rent)::float                                           AS "lastRent"
    FROM (
      SELECT
        frb.*,
        FIRST_VALUE(frb.amount_paid + frb.amount_due) OVER w AS first_rent,
        LAST_VALUE(frb.amount_paid + frb.amount_due)  OVER w AS last_rent
      FROM dashboard.fact_rent_billings frb
      WINDOW w AS (
        PARTITION BY frb.asset_id, frb.lease_id
        ORDER BY frb.billing_month
        ROWS BETWEEN UNBOUNDED PRECEDING AND UNBOUNDED FOLLOWING
      )
    ) sub
    GROUP BY
      asset_id, tenant_id, lease_id,
      contract_code, lease_start, lease_end, lease_term_type
  `)

  const currentLeases: { assetId: bigint; leaseId: bigint }[] =
    await (db as any).$queryRawUnsafe(`
      SELECT la.asset_id AS "assetId", l.lease_id AS "leaseId"
      FROM public.lease_assets la
      JOIN public.leases l ON la.lease_id = l.lease_id
      WHERE l.lease_end IS NULL
         OR l.lease_end >= now()
    `)

  const currentLeaseMap = new Map(
    currentLeases.map(c => [`${c.assetId}:${c.leaseId}`, true])
  )

  let count = 0
  for (const r of rows) {
    const isCurrent = currentLeaseMap.has(`${r.assetId}:${r.leaseId}`)

    const data = {
      assetId:           r.assetId,
      tenantId:          r.tenantId,
      leaseId:           r.leaseId,
      contractCode:      r.contractCode,
      leaseStart:        r.leaseStart,
      leaseEnd:          r.leaseEnd,
      termType:          r.termType,
      isCurrent,
      totalMonthsBilled: r.totalBilled,
      totalMonthsPaid:   r.totalPaid,
      totalAmountPaid:   r.totalAmountPaid,
      totalAmountLost:   Math.max(0, r.totalAmountLost),
      avgMonthlyRent:    r.avgPaid ?? 0,
      firstRent:         r.firstRent ?? 0,
      lastRent:          r.lastRent ?? 0,
    }

    await (db as any).martAssetTenantHistory.upsert({
      where:  { assetId_leaseId: { assetId: r.assetId, leaseId: r.leaseId } },
      create: data,
      update: { ...data, assetId: undefined, leaseId: undefined },
    })
    count++
  }

  log.info(`mart_asset_tenant_history: ${count} rows upserted`)
  return count
}
// ─── 5b. mart_asset_value_history ────────────────────────────────────────────

export async function computeAssetValueHistory(db: DbClient): Promise<number> {
  log.info('Computing mart_asset_value_history...')

  const appraisals: {
    assetId:       bigint
    appraisalYear: number
    appraisalDate: Date | null
    appraisedValue: number
    appraiser:     string | null
    bookValue:     number | null
  }[] = await (db as any).$queryRawUnsafe(`
    SELECT
      aa.asset_id        AS "assetId",
      aa.appraisal_year  AS "appraisalYear",
      aa.appraisal_date  AS "appraisalDate",
      aa.appraised_value::float AS "appraisedValue",
      aa.appraiser,
      a.book_value::float AS "bookValue"
    FROM public.asset_appraisals aa
    JOIN public.assets a ON aa.asset_id = a.asset_id
    ORDER BY aa.asset_id, aa.appraisal_year ASC
  `)

  // Group by asset
  const byAsset = new Map<string, typeof appraisals>()
  for (const r of appraisals) {
    const key = String(r.assetId)
    if (!byAsset.has(key)) byAsset.set(key, [])
    byAsset.get(key)!.push(r)
  }

  let count = 0
  for (const [, rows] of byAsset) {
    const first = rows[0]

    for (let i = 0; i < rows.length; i++) {
      const row  = rows[i]
      const prev = rows[i - 1] ?? null

      const cagrFromPrevious = prev
        ? cagr(prev.appraisedValue, row.appraisedValue, row.appraisalYear - prev.appraisalYear)
        : null
      const yearsSincePrevious = prev ? row.appraisalYear - prev.appraisalYear : null

      const cagrFromFirst = i > 0
        ? cagr(first.appraisedValue, row.appraisedValue, row.appraisalYear - first.appraisalYear)
        : null
      const yearsSinceFirst = i > 0 ? row.appraisalYear - first.appraisalYear : null

      const surplusOverBook = row.bookValue
        ? row.appraisedValue - row.bookValue
        : null

      const data = {
        assetId:              row.assetId,
        appraisalYear:        row.appraisalYear,
        appraisalDate:        row.appraisalDate,
        appraisedValue:       row.appraisedValue,
        appraiser:            row.appraiser,
        cagrFromPrevious,
        yearsSincePrevious,
        cagrFromFirst,
        yearsSinceFirst,
        bookValueAtAppraisal: row.bookValue,
        surplusOverBook,
      }

      await (db as any).martAssetValueHistory.upsert({
        where:  { assetId_appraisalYear: { assetId: row.assetId, appraisalYear: row.appraisalYear } },
        create: data,
        update: { ...data, assetId: undefined, appraisalYear: undefined },
      })
      count++
    }
  }

  log.info(`mart_asset_value_history: ${count} rows upserted`)
  return count
}

// ─── 5c. mart_total_return ────────────────────────────────────────────────────

export async function computeTotalReturn(db: DbClient): Promise<number> {
  log.info('Computing mart_total_return...')

  const assets: {
    assetId:        bigint
    sellingPrice:   number | null
    appraisalValue: number | null
    bookValue:      number | null
    annualImi:      number | null
  }[] = await (db as any).$queryRawUnsafe(`
    SELECT
      asset_id                    AS "assetId",
      selling_price::float        AS "sellingPrice",
      appraisal_value::float      AS "appraisalValue",
      book_value::float           AS "bookValue",
      annual_imi_value::float     AS "annualImi"
    FROM public.assets
  `)

  let count = 0

  for (const asset of assets) {
    const referenceValue = resolveReferenceValue(
      asset.sellingPrice,
      asset.appraisalValue,
      asset.bookValue,
    )

    // Annual rent/cost from last 12 months of snapshots
    const annuals: any = await (db as any).$queryRawUnsafe(`
      SELECT
        SUM(rent_due)::float    AS "annualRentDue",
        SUM(rent_paid)::float   AS "annualRentPaid",
        SUM(total_cost)::float  AS "annualTotalCosts"
      FROM dashboard.fact_asset_monthly_snapshots
      WHERE asset_id = $1
        AND snapshot_month >= now() - INTERVAL '12 months'
    `, asset.assetId)

    const annualRentDue    = annuals[0]?.annualRentDue    ?? 0
    const annualRentPaid   = annuals[0]?.annualRentPaid   ?? 0
    const annualTotalCosts = annuals[0]?.annualTotalCosts ?? 0
    const annualImi        = asset.annualImi ?? 0
    const annualNoi        = annualRentPaid - annualTotalCosts

    // Capital appreciation from value history
    const valueHistory: any = await (db as any).$queryRawUnsafe(`
      SELECT
        MIN(appraised_value)::float AS "firstValue",
        MAX(appraised_value) FILTER (
          WHERE appraisal_year = (
            SELECT MAX(appraisal_year)
            FROM dashboard.mart_asset_value_history
            WHERE asset_id = $1
          )
        )::float AS "latestValue",
        (MAX(appraisal_year) - MIN(appraisal_year))::float AS "spanYears"
      FROM dashboard.mart_asset_value_history
      WHERE asset_id = $1
    `, asset.assetId)

    const firstValue  = valueHistory[0]?.firstValue  ?? null
    const latestValue = valueHistory[0]?.latestValue ?? null
    const spanYears   = valueHistory[0]?.spanYears   ?? null

    const capitalAppreciationPct =
      firstValue && latestValue && spanYears && spanYears > 0
        ? cagr(firstValue, latestValue, spanYears)
        : null

    // Total return = NOI yield + CAGR
    const incomeReturnPct = referenceValue && referenceValue > 0
      ? annualNoi / referenceValue
      : null

    const totalReturnPct =
      incomeReturnPct !== null && capitalAppreciationPct !== null
        ? incomeReturnPct + capitalAppreciationPct
        : incomeReturnPct ?? capitalAppreciationPct ?? null

        const clampPct = (v: number | null) =>
  v === null || !isFinite(v) ? null : Math.max(-9999.9999, Math.min(9999.9999, v))


    const data = {
      referenceValue,
      annualRentDue,
      annualRentPaid,
      annualTotalCosts,
      annualImi,
      annualNoi,
      firstAppraisalValue:    firstValue,
      latestAppraisalValue:   latestValue,
      appraisalSpanYears:     spanYears,
      capitalAppreciationPct: clampPct(capitalAppreciationPct),  
  totalReturnPct:         clampPct(totalReturnPct),     
    }

    await (db as any).martTotalReturn.upsert({
      where:  { assetId: asset.assetId },
      create: { assetId: asset.assetId, ...data },
      update: data,
    })
    count++
  }

  log.info(`mart_total_return: ${count} rows upserted`)
  return count
}

// ─── 5d. mart_amenity_impact ──────────────────────────────────────────────────

export async function computeAmenityImpact(db: DbClient): Promise<number> {
  log.info('Computing mart_amenity_impact...')

  const amenityKeys = [
    'has_garage', 'has_parking_spot', 'has_air_conditioning',
    'has_solar_panels', 'has_heat_pump', 'has_wallbox',
    'has_balcony', 'has_terrace', 'has_equipped_kitchen',
    'has_central_heating', 'has_cctv', 'has_doorman', 'has_home_automation',
  ]

  // Clear and recompute — small table
  await (db as any).martAmenityImpact.deleteMany({})

  let count = 0
  for (const key of amenityKeys) {
    // Average rent per m² for assets WITH vs WITHOUT this amenity
    // Using last 12 months of paid billings
    const result: any = await (db as any).$queryRawUnsafe(`
      SELECT
        da.${key}                                        AS has_amenity,
        COUNT(DISTINCT da.asset_id)::int                 AS asset_count,
        AVG(
          CASE
            WHEN da.gross_floor_area_sqm IS NOT NULL
              AND da.gross_floor_area_sqm > 0
            THEN frb.amount_paid::float / da.gross_floor_area_sqm::float
          END
        )                                                AS avg_rent_sqm
      FROM dashboard.dim_assets da
      JOIN dashboard.fact_rent_billings frb
        ON da.asset_id = frb.asset_id
       AND frb.billing_month >= now() - INTERVAL '12 months'
       AND frb.status = 'PAID'
      WHERE da.gross_floor_area_sqm IS NOT NULL
        AND da.gross_floor_area_sqm > 0
      GROUP BY da.${key}
    `)

    const withRow    = result.find((r: any) => r.has_amenity === true)
    const withoutRow = result.find((r: any) => r.has_amenity === false)

    const avgWith    = withRow?.avg_rent_sqm    ?? null
    const avgWithout = withoutRow?.avg_rent_sqm ?? null
    const delta      = avgWith !== null && avgWithout !== null ? avgWith - avgWithout : null
    const deltaPct   = delta !== null && avgWithout && avgWithout > 0
      ? (delta / avgWithout) * 100
      : null

    await (db as any).martAmenityImpact.create({
      data: {
        amenityKey:           key,
        assetsWithAmenity:    withRow?.asset_count    ?? 0,
        assetsWithoutAmenity: withoutRow?.asset_count ?? 0,
        avgRentSqmWith:       avgWith,
        avgRentSqmWithout:    avgWithout,
        rentSqmDelta:         delta,
        rentSqmDeltaPct:      deltaPct,
        propertyTypeFilter:   null,  // null = all types; can be re-run per type
        assetId:              null,
      },
    })
    count++
  }

  log.info(`mart_amenity_impact: ${count} rows created`)
  return count
}

// ─── Phase 5 orchestrator ─────────────────────────────────────────────────────

export async function runPhase5(db: DbClient): Promise<Record<string, number>> {
  log.info('=== Phase 5: Tenant History, Value History, Total Return, Amenity Impact ===')
  const counts = {
    mart_asset_tenant_history: await computeAssetTenantHistory(db),
    mart_asset_value_history:  await computeAssetValueHistory(db),
    mart_total_return:         await computeTotalReturn(db),
    mart_amenity_impact:       await computeAmenityImpact(db),
  }
  log.info('=== Phase 5 complete ===')
  return counts
}