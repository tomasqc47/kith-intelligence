// etl/phases/phase4-mart-vacancy-scores.ts
// Computes:
//   4a. mart_vacancy_periods  — gap detection per asset
//   4b. mart_lease_expiry     — active/recent lease projections
//   4c. mart_asset_scores     — sell score + income stability score


import type { DbClient } from '../utils/types.js'
import { createLogger } from '../utils/logger.js'

import { clamp, monthsBetween, resolveReferenceValue } from '../utils/types.js'

const log = createLogger('Phase4')

// ─── 4a. mart_vacancy_periods ─────────────────────────────────────────────────

export async function computeVacancyPeriods(db: DbClient): Promise<number> {
  log.info('Computing mart_vacancy_periods...')

  // Get all leases per asset, ordered by start date
  const leases: {
    assetId:    bigint
    leaseId:    bigint
    leaseStart: Date
    leaseEnd:   Date | null
  }[] = await (db as any).$queryRawUnsafe(`
    SELECT
      la.asset_id   AS "assetId",
      l.lease_id    AS "leaseId",
      l.lease_start AS "leaseStart",
      l.lease_end   AS "leaseEnd"
    FROM public.lease_assets la
    JOIN public.leases l ON la.lease_id = l.lease_id
    ORDER BY la.asset_id, l.lease_start ASC
  `)

  // Get monthly holding costs per asset for cost accumulation
  const costs: { assetId: bigint; costMonth: Date; totalMonthlyCost: number }[] =
    await (db as any).$queryRawUnsafe(`
      SELECT
        asset_id         AS "assetId",
        cost_month       AS "costMonth",
        total_monthly_cost::float AS "totalMonthlyCost"
      FROM dashboard.fact_asset_monthly_costs
      ORDER BY asset_id, cost_month ASC
    `)

  const costMap = new Map<string, number>()
  for (const c of costs) {
    const key = `${c.assetId}:${c.costMonth.getFullYear()}:${c.costMonth.getMonth()}`
    costMap.set(key, c.totalMonthlyCost)
  }

  // Group leases by asset
  const byAsset = new Map<string, typeof leases>()
  for (const l of leases) {
    const key = String(l.assetId)
    if (!byAsset.has(key)) byAsset.set(key, [])
    byAsset.get(key)!.push(l)
  }

  // Clear existing rows — full recompute
  await (db as any).martVacancyPeriod.deleteMany({})

  const now = new Date()
  let count = 0

  for (const [assetKey, assetLeases] of byAsset) {
    const assetId = assetLeases[0].assetId

    // Find gaps between consecutive leases (HARD vacancies)
    for (let i = 0; i < assetLeases.length; i++) {
      const curr = assetLeases[i]
      const next = assetLeases[i + 1] ?? null

      const gapStart = curr.leaseEnd ?? null
      const gapEnd   = next?.leaseStart ?? null

      // Gap after current lease ended
      if (gapStart) {
        const endDate   = gapEnd ?? now
        const duration  = monthsBetween(gapStart, endDate)
        if (duration > 0) {
          const holdingCost = accumulateCost(costMap, assetId, gapStart, endDate)
          // Estimate lost rent from last known base_rent of this lease
          const lastRent = await getLastRent(db, curr.leaseId, curr.assetId)
          const rentLost = lastRent * duration

          await (db as any).martVacancyPeriod.create({
            data: {
              assetId,
              vacancyType:      'HARD',
              startDate:        gapStart,
              endDate:          gapEnd ?? null,
              durationMonths:   duration,
              isOngoing:        !gapEnd,
              holdingCostTotal: holdingCost,
              rentLostTotal:    rentLost,
              precedingLeaseId: curr.leaseId,
              followingLeaseId: next?.leaseId ?? null,
            },
          })
          count++
        }
      }
    }

    // SOFT vacancies: billing rows that are OVERDUE or WAIVED within an active lease
    // SOFT vacancies agrupadas por períodos contíguos, não um único bloco global
const softRows: { billingMonth: Date; amountDue: number; amountPaid: number }[] =
  await (db as any).$queryRawUnsafe(`
    SELECT
      billing_month  AS "billingMonth",
      amount_due::float  AS "amountDue",
      amount_paid::float AS "amountPaid"
    FROM dashboard.fact_rent_billings
    WHERE asset_id = $1
      AND status IN ('OVERDUE', 'WAIVED')
    ORDER BY billing_month ASC
  `, assetId)

if (softRows.length > 0) {
  // Agrupar em períodos contíguos (gap > 1 mês = novo período)
  const periods: typeof softRows[] = []
  let currentPeriod: typeof softRows = [softRows[0]]

  for (let i = 1; i < softRows.length; i++) {
    const prev = softRows[i - 1].billingMonth
    const curr = softRows[i].billingMonth
const monthDiff = (curr.getUTCFullYear() - prev.getUTCFullYear()) * 12 + (curr.getUTCMonth() - prev.getUTCMonth())
    if (monthDiff <= 1) {
      currentPeriod.push(softRows[i])
    } else {
      periods.push(currentPeriod)
      currentPeriod = [softRows[i]]
    }
  }
  periods.push(currentPeriod)

  for (const period of periods) {
    const startDate = period[0].billingMonth
    const endDate   = period[period.length - 1].billingMonth
    const duration  = monthsBetween(startDate, endDate) + 1
    const rentLost  = period.reduce((a, r) => a + (r.amountDue - r.amountPaid), 0)
    const holdingCost = accumulateCost(costMap, assetId, startDate, endDate)

    await (db as any).martVacancyPeriod.create({
      data: {
        assetId,
        vacancyType:      'SOFT',
        startDate,
        endDate,
        durationMonths:   duration,
        isOngoing:        false,
        holdingCostTotal: holdingCost,
        rentLostTotal:    Math.max(0, rentLost),
        precedingLeaseId: null,
        followingLeaseId: null,
      },
    })
    count++
  }
}
  }

  log.info(`mart_vacancy_periods: ${count} rows created`)
  return count
}

async function getLastRent(
  db:      DbClient,
  leaseId: bigint,
  assetId: bigint,
): Promise<number> {
  const row: any = await (db as any).$queryRawUnsafe(`
    SELECT COALESCE(
      (SELECT base_rent::float
       FROM public.lease_asset_base_rents
       WHERE lease_id = $1 AND asset_id = $2
       ORDER BY year DESC LIMIT 1),
      (SELECT base_rent::float
       FROM public.lease_assets
       WHERE lease_id = $1 AND asset_id = $2
       LIMIT 1),
      0
    ) AS base_rent
  `, leaseId, assetId)
  return row[0]?.base_rent ?? 0
}

function accumulateCost(
  costMap: Map<string, number>,
  assetId: bigint,
  start:   Date,
  end:     Date,
): number {
  let total = 0
let cur = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1))
while (cur <= end) {
  const key = `${assetId}:${cur.getUTCFullYear()}:${cur.getUTCMonth()}`
  total += costMap.get(key) ?? 0
  cur = new Date(Date.UTC(cur.getUTCFullYear(), cur.getUTCMonth() + 1, 1))
}
  return total
}

// ─── 4b. mart_lease_expiry ────────────────────────────────────────────────────

export async function computeLeaseExpiry(db: DbClient): Promise<number> {
  log.info('Computing mart_lease_expiry...')

  const leases: {
    leaseId:      bigint
    assetId:      bigint
    tenantId:     bigint
    contractCode: string | null
    leaseStart:   Date
    leaseEnd:     Date | null
    termType:     string
    depositAmount: number | null
    baseRent:     number
  }[] = await (db as any).$queryRawUnsafe(`
    SELECT
      l.lease_id        AS "leaseId",
      la.asset_id       AS "assetId",
      l.tenant_id       AS "tenantId",
      l.contract_code   AS "contractCode",
      l.lease_start     AS "leaseStart",
      l.lease_end       AS "leaseEnd",
      l.term_type::text AS "termType",
      l.deposit_amount::float AS "depositAmount",
      COALESCE(
        (SELECT labr.base_rent::float
         FROM public.lease_asset_base_rents labr
         WHERE labr.lease_id = l.lease_id
           AND labr.asset_id = la.asset_id
           AND labr.year = EXTRACT(YEAR FROM now())::int
         LIMIT 1),
        la.base_rent::float
      ) AS "baseRent"
    FROM public.leases l
    JOIN public.lease_assets la ON l.lease_id = la.lease_id
    WHERE l.lease_end IS NULL
       OR l.lease_end >= now() - INTERVAL '12 months'
  `)

  const now = new Date()
  let count = 0

  for (const lease of leases) {
    const isActive      = !lease.leaseEnd || lease.leaseEnd >= now
    const monthsRemaining = lease.leaseEnd
      ? Math.max(0, monthsBetween(now, lease.leaseEnd))
      : null

    // Projected remaining income: use trend slope if available
    const trend: any = await (db as any).martRentTrend.findUnique({
      where: { assetId_leaseId: { assetId: lease.assetId, leaseId: lease.leaseId } },
    })

    let projectedRemainingIncome: number | null = null
if (monthsRemaining !== null && Number(monthsRemaining) > 0) {
      if (trend) {
        let proj = 0
for (let i = 1; i <= Number(monthsRemaining); i++) {
        proj += Math.max(0, Number(trend.interceptEur) + Number(trend.slopeEurPerMonth) * (Number(trend.billingMonthsCount) + i))
        }
        projectedRemainingIncome = proj
      } else {
        // No trend data — use flat current base rent
        projectedRemainingIncome = Number(lease.baseRent) * monthsRemaining      }
    }

    // Renewal likelihood heuristic
    const overdueCount: any = await (db as any).$queryRawUnsafe(`
      SELECT COUNT(*) AS cnt
      FROM dashboard.fact_rent_billings
      WHERE lease_id = $1 AND asset_id = $2 AND status = 'OVERDUE'
    `, lease.leaseId, lease.assetId)
    const hasOverdue = Number(overdueCount[0]?.cnt ?? 0) > 0

    let renewalLikelihood: string
     if (lease.termType === 'NON_RENEWABLE' || !isActive) {
      renewalLikelihood = 'LOW';
    } else if (lease.termType === 'RENEWABLE') {
      // Se é renovável e não há dívida, a probabilidade é alta por defeito
      renewalLikelihood = (monthsRemaining !== null && monthsRemaining <= 1) ? 'MEDIUM' : 'HIGH';
    } else {
      // Para contratos de prazo fixo (não automáticos)
      if (monthsRemaining !== null && monthsRemaining <= 3) {
        renewalLikelihood = 'LOW'; // Se faltam 3 meses e não renovou, o risco é real
      } else {
        renewalLikelihood = 'MEDIUM';
      }
    }
   

    const data = {
      assetId:                  lease.assetId,
      tenantId:                 lease.tenantId,
      contractCode:             lease.contractCode,
      leaseStart:               lease.leaseStart,
      leaseEnd:                 lease.leaseEnd,
      termType:                 lease.termType,
      isActive,
      monthsRemaining,
      currentBaseRent:          lease.baseRent,
      depositAmount:            lease.depositAmount,
      projectedRemainingIncome,
      renewalLikelihood,
    }

    await (db as any).martLeaseExpiry.upsert({
      where:  { leaseId: lease.leaseId },
      create: { leaseId: lease.leaseId, ...data },
      update: data,
    })
    count++
  }

  log.info(`mart_lease_expiry: ${count} rows upserted`)
  return count
}

// ─── 4c. mart_asset_scores ────────────────────────────────────────────────────

export async function computeAssetScores(db: DbClient): Promise<number> {
  log.info('Computing mart_asset_scores...')

  const assets: {
    assetId:           bigint
    sellingPrice:      number | null
    appraisalValue:    number | null
    bookValue:         number | null
    annualImiValue:    number | null
    annualInsurance:   number | null
    annualMaintenance: number | null
    monthlyCondoCost:  number | null
    okToSell:          boolean | null
    financingGuarantee: boolean
  }[] = await (db as any).$queryRawUnsafe(`
    SELECT
      asset_id             AS "assetId",
      selling_price::float AS "sellingPrice",
      appraisal_value::float AS "appraisalValue",
      book_value::float    AS "bookValue",
      annual_imi_value::float AS "annualImiValue",
      annual_insurance::float AS "annualInsurance",
      annual_maintenance_cost::float AS "annualMaintenance",
      monthly_condo_cost::float AS "monthlyCondoCost",
      ok_to_sell           AS "okToSell",
      financing_guarantee  AS "financingGuarantee"
    FROM public.assets
  `)

  const now = new Date()
  let count = 0

  for (const asset of assets) {
    // Vacancy months (current ongoing hard vacancy)
    const ongoingVacancy: any = await (db as any).martVacancyPeriod.findFirst({
      where:   { assetId: asset.assetId, vacancyType: 'HARD', isOngoing: true },
      orderBy: { startDate: 'desc' },
    })
    const currentVacancyMonths = ongoingVacancy
      ? monthsBetween(ongoingVacancy.startDate, now)
      : 0

    // Total vacancy months (all hard periods)
    const allHardVacancies: any[] = await (db as any).martVacancyPeriod.findMany({
      where: { assetId: asset.assetId, vacancyType: 'HARD' },
    })
    const totalVacancyMonths = allHardVacancies.reduce(
      (a: number, v: any) => a + Number(v.durationMonths), 0
    )

    // Holding cost since vacancy started
    const holdingCostSinceVacant = ongoingVacancy
      ? Number(ongoingVacancy.holdingCostTotal)
      : 0

    // Annual holding cost
    const annualHoldingCost =
      (asset.annualImiValue    ?? 0) +
      (asset.annualInsurance   ?? 0) +
      (asset.annualMaintenance ?? 0) +
      ((asset.monthlyCondoCost ?? 0) * 12)

    const referenceValue = resolveReferenceValue(
      asset.sellingPrice,
      asset.appraisalValue,
      asset.bookValue,
    )

    const breakEvenMonths = referenceValue && annualHoldingCost > 0
      ? holdingCostSinceVacant / (annualHoldingCost / 12)
      : null

    // ── Sell score ────────────────────────────────────────────────────────────
    const base = clamp(currentVacancyMonths / 24 * 40, 0, 40)
    const cost = referenceValue
      ? clamp(holdingCostSinceVacant / referenceValue * 100 * 30, 0, 30)
      : 0
    const flag = asset.okToSell ? 20 : 0
    const fin  = asset.financingGuarantee ? -15 : 0
    const sellScore = clamp(base + cost + flag + fin, 0, 100)

    const sellRecommendation =
      sellScore >= 80 ? 'STRONG_SELL'   :
      sellScore >= 50 ? 'CONSIDER_SELL' :
      sellScore >= 20 ? 'HOLD'          : 'DO_NOT_SELL'

    // ── Income stability score ────────────────────────────────────────────────
    const billingStats: any = await (db as any).$queryRawUnsafe(`
      SELECT
        COUNT(*)                                    AS total_billed,
        COUNT(*) FILTER (WHERE status = 'PAID')     AS paid_count,
        COUNT(*) FILTER (WHERE status = 'OVERDUE')  AS overdue_count,
        COUNT(*) FILTER (WHERE status = 'WAIVED')   AS waived_count
      FROM dashboard.fact_rent_billings
      WHERE asset_id = $1
    `, asset.assetId)

    const stats            = billingStats[0]
    const totalBilled      = Number(stats?.total_billed  ?? 0)
    const paidCount        = Number(stats?.paid_count    ?? 0)
    const overdueCount     = Number(stats?.overdue_count ?? 0)
    const waivedCount      = Number(stats?.waived_count  ?? 0)
    const consistencyPct   = totalBilled > 0 ? (paidCount / totalBilled) * 100 : 0

    const activeExpiry: any = await (db as any).martLeaseExpiry.findFirst({
      where:   { assetId: asset.assetId, isActive: true },
      orderBy: { leaseStart: 'desc' },
    })
    const monthsRemaining  = activeExpiry ? Number(activeExpiry.monthsRemaining ?? 0) : 0

    // Scoring components
    const s1 = clamp(consistencyPct / 100 * 40, 0, 40)  // payment consistency
    const s2 = clamp(monthsRemaining / 24 * 25, 0, 25)  // lease term remaining
    const s3 = totalBilled > 0 ? 20 : 0                 // has billing history
    const s4 = clamp(15 - overdueCount * 3, 0, 15)      // overdue penalty
    const incomeStabilityScore = clamp(s1 + s2 + s3 + s4, 0, 100)

    const incomeStabilityLabel =
      incomeStabilityScore >= 70 ? 'STABLE'   :
      incomeStabilityScore >= 40 ? 'MODERATE' : 'UNSTABLE'

    const data = {
      currentVacancyMonths,
      totalVacancyMonths,
      holdingCostSinceVacant,
      annualHoldingCost,
      referenceValue,
      breakEvenMonths,
      sellScore,
      sellRecommendation,
      okToSell:           asset.okToSell,
      financingGuarantee: asset.financingGuarantee,
      incomeStabilityScore,
      incomeStabilityLabel,
      totalBilledMonths:      totalBilled,
      paidMonthsCount:        paidCount,
      overdueMonthsCount:     overdueCount,
      waivedMonthsCount:      waivedCount,
      paymentConsistencyPct:  consistencyPct,
    }

    await (db as any).martAssetScores.upsert({
      where:  { assetId: asset.assetId },
      create: { assetId: asset.assetId, ...data },
      update: data,
    })
    count++
  }

  log.info(`mart_asset_scores: ${count} rows upserted`)
  return count
}

// ─── Phase 4 orchestrator ─────────────────────────────────────────────────────

export async function runPhase4(db: DbClient): Promise<Record<string, number>> {
  log.info('=== Phase 4: Vacancy, Lease Expiry, Asset Scores ===')
  const counts = {
    mart_vacancy_periods: await computeVacancyPeriods(db),
    mart_lease_expiry:    await computeLeaseExpiry(db),
    mart_asset_scores:    await computeAssetScores(db),
  }
  log.info('=== Phase 4 complete ===')
  return counts
}