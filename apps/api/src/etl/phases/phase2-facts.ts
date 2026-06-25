// etl/phases/phase2-facts.ts
// Populates all four fact tables via cross-schema SQL.
// Runs after Phase 1 — all dimensions must exist first.

import type { DbClient } from '../utils/types.js'
import { createLogger } from '../utils/logger.js'


const log = createLogger('Phase2')

// ─── 2a. fact_rent_billings ───────────────────────────────────────────────────
// Source: public.rent_billings
// Joins: leases (tenant_id, contract_code, lease_start, lease_end, term_type)
//        assets (property_type, state, development_id, cost_center_id)
//        developments (region)

export async function upsertFactRentBillings(db: DbClient): Promise<number> {
  log.info('Upserting fact_rent_billings...')

  await (db as any).$executeRawUnsafe(`
    INSERT INTO dashboard.fact_rent_billings (
      billing_id, lease_id, contract_code,
      asset_id, tenant_id, date_id,
      billing_month, amount_due, amount_paid,
      status, paid_on,
      property_type, asset_state,
      development_id, cost_center_id, region,
      lease_term_type, lease_start, lease_end,
      updated_at
    )
    SELECT
      rb.billing_id,
      rb.lease_id,
      l.contract_code,
      rb.asset_id,
      l.tenant_id,
     (EXTRACT(YEAR FROM rb.billing_month)::int * 10000
  + EXTRACT(MONTH FROM rb.billing_month)::int * 100
  + 1)   AS date_id,
      rb.billing_month,
      rb.amount_due,
      rb.amount_paid,
      rb.status::text,
      rb.paid_on,
      a.property_type::text,
      a.state::text,
      a.development_id,
      a.cost_center_id,
      d.region,
      l.term_type::text,
      l.lease_start,
      l.lease_end,
      now()
    FROM public.rent_billings rb
    JOIN  public.leases       l  ON rb.lease_id       = l.lease_id
    JOIN  public.assets       a  ON rb.asset_id       = a.asset_id
    LEFT JOIN public.developments d ON a.development_id = d.development_id
    ON CONFLICT (lease_id, asset_id, billing_month) DO UPDATE SET
      amount_due    = EXCLUDED.amount_due,
      amount_paid   = EXCLUDED.amount_paid,
      status        = EXCLUDED.status,
      paid_on       = EXCLUDED.paid_on,
      asset_state   = EXCLUDED.asset_state,
      updated_at    = now()
  `)

  const result = await (db as any).factRentBilling.count()
  log.info(`fact_rent_billings: ${result} rows total`)
  return result
}

// ─── 2b. fact_condo_payments ─────────────────────────────────────────────────
// Source: public.condo_payments
// Joins: assets (development_id, cost_center_id)

export async function upsertFactCondoPayments(db: DbClient): Promise<number> {
  log.info('Upserting fact_condo_payments...')

  await (db as any).$executeRawUnsafe(`
    INSERT INTO dashboard.fact_condo_payments (
      payment_id, condo_id, asset_id, date_id,
      payment_month, amount_due, amount_paid,
      status, paid_on,
      development_id, cost_center_id,
      updated_at
    )
    SELECT
      cp.payment_id,
      cp.condo_id,
      cp.asset_id,
      (EXTRACT(YEAR FROM cp.payment_month)::int * 10000
  + EXTRACT(MONTH FROM cp.payment_month)::int * 100
  + 1)   AS date_id,
      cp.payment_month,
      cp.amount_due,
      cp.amount_paid,
      cp.status::text,
      cp.paid_on,
      a.development_id,
      a.cost_center_id,
      now()
    FROM public.condo_payments cp
    JOIN public.assets a ON cp.asset_id = a.asset_id
    ON CONFLICT (condo_id, asset_id, payment_month) DO UPDATE SET
      amount_due   = EXCLUDED.amount_due,
      amount_paid  = EXCLUDED.amount_paid,
      status       = EXCLUDED.status,
      paid_on      = EXCLUDED.paid_on,
      updated_at   = now()
  `)

  const result = await (db as any).factCondoPayment.count()
  log.info(`fact_condo_payments: ${result} rows total`)
  return result
}

// ─── 2c. fact_asset_monthly_costs ────────────────────────────────────────────
// Derived from public.assets static annual values, prorated monthly.
// One row per asset per month — generated for all months in dim_dates
// where isFuture = false AND the asset existed (construction_year ≤ year).
// Condo fee: uses condo_assets.total_monthly_fee if available,
//            falls back to assets.monthly_condo_cost.
export async function upsertFactAssetMonthlyCosts(db: DbClient): Promise<number> {
  log.info('Upserting fact_asset_monthly_costs...')
  await (db as any).$executeRawUnsafe(`
    INSERT INTO dashboard.fact_asset_monthly_costs (
      asset_id, date_id, cost_month,
      imi_monthly, insurance_monthly, maintenance_monthly,
      condo_fee_monthly, total_monthly_cost,
      development_id, cost_center_id,
      updated_at
    )
    SELECT
      a.asset_id,
      dd.date_id,
      make_date(dd.year, dd.month, 1)::timestamptz   AS cost_month,
      COALESCE(a.annual_imi_value,       0) / 12     AS imi_monthly,
      COALESCE(a.annual_insurance,       0) / 12     AS insurance_monthly,
      COALESCE(a.annual_maintenance_cost,0) / 12     AS maintenance_monthly,
      COALESCE(
        (SELECT ca.total_monthly_fee
         FROM public.condo_assets ca
         WHERE ca.asset_id = a.asset_id
         LIMIT 1),
        a.monthly_condo_cost,
        0
      )                                              AS condo_fee_monthly,
      COALESCE(a.annual_imi_value,       0) / 12
        + COALESCE(a.annual_insurance,   0) / 12
        + COALESCE(a.annual_maintenance_cost, 0) / 12
        + COALESCE(
            (SELECT ca.total_monthly_fee
             FROM public.condo_assets ca
             WHERE ca.asset_id = a.asset_id
             LIMIT 1),
            a.monthly_condo_cost,
            0
          )                                          AS total_monthly_cost,
      a.development_id,
      a.cost_center_id,
      now()
    FROM public.assets a
    CROSS JOIN dashboard.dim_dates dd
    WHERE dd.is_future = false
      AND EXTRACT(DAY FROM dd.date)::int = 1
      AND (a.construction_year IS NULL OR a.construction_year <= dd.year)
      AND dd.date >= a.start_of_management::date
    ON CONFLICT (asset_id, cost_month) DO UPDATE SET
      imi_monthly          = EXCLUDED.imi_monthly,
      insurance_monthly    = EXCLUDED.insurance_monthly,
      maintenance_monthly  = EXCLUDED.maintenance_monthly,
      condo_fee_monthly    = EXCLUDED.condo_fee_monthly,
      total_monthly_cost   = EXCLUDED.total_monthly_cost,
      updated_at           = now()
  `)
  const result = await (db as any).factAssetMonthlyCost.count()
  log.info(`fact_asset_monthly_costs: ${result} rows total`)
  return result
}

// ─── 2d. fact_asset_monthly_snapshots ────────────────────────────────────────
// Master NOI table. Built last — depends on 2a and 2c being current.
// One row per asset per month.
// rent_due/paid = sum of fact_rent_billings for that asset+month.
// total_cost    = fact_asset_monthly_costs for that asset+month.
// active lease  = lease_assets where lease_start <= month AND (lease_end IS NULL OR lease_end >= month)

export async function upsertFactAssetMonthlySnapshots(db: DbClient): Promise<number> {
  log.info('Upserting fact_asset_monthly_snapshots...')

  await (db as any).$executeRawUnsafe(`
    INSERT INTO dashboard.fact_asset_monthly_snapshots (
      asset_id, date_id, snapshot_month,
      rent_due, rent_paid,
      total_cost,
      asset_state,
      active_lease_id, active_tenant_id, active_base_rent,
      development_id, cost_center_id, property_type, region,
      updated_at
    )
    SELECT
      a.asset_id,
      dd.date_id,
      make_date(dd.year, dd.month, 1)::timestamptz   AS snapshot_month,

      -- Revenue: sum billings for this asset this month
      COALESCE(rb_agg.rent_due,  0)                  AS rent_due,
      COALESCE(rb_agg.rent_paid, 0)                  AS rent_paid,

      -- Costs: from cost fact
      COALESCE(mc.total_monthly_cost, 0)             AS total_cost,

      -- Asset state snapshot: use current state (simplification;
      -- full state history would require an OLTP state log table)
      a.state::text                                  AS asset_state,

      -- Active lease this month
      al.lease_id                                    AS active_lease_id,
      al.tenant_id                                   AS active_tenant_id,
      al.base_rent                                   AS active_base_rent,

      a.development_id,
      a.cost_center_id,
      a.property_type::text,
      d.region,
      now()

    FROM public.assets a
    CROSS JOIN dashboard.dim_dates dd
    LEFT JOIN public.developments d ON a.development_id = d.development_id

    -- Billing aggregates for this month
    LEFT JOIN (
      SELECT
        asset_id,
        date_id,
        SUM(amount_due)  AS rent_due,
        SUM(amount_paid) AS rent_paid
      FROM dashboard.fact_rent_billings
      GROUP BY asset_id, date_id
    ) rb_agg ON rb_agg.asset_id = a.asset_id AND rb_agg.date_id = dd.date_id

    -- Cost for this month
    LEFT JOIN dashboard.fact_asset_monthly_costs mc
      ON mc.asset_id = a.asset_id AND mc.date_id = dd.date_id

    -- Active lease for this month: most recent lease where start <= month_start
    -- and (end is null or end >= month_start)
    LEFT JOIN LATERAL (
      SELECT
        la.lease_id,
        l.tenant_id,
        -- Use lease_asset_base_rents for the matching year if available,
        -- else fall back to lease_assets.base_rent
        COALESCE(
          (SELECT labr.base_rent
           FROM public.lease_asset_base_rents labr
           WHERE labr.lease_id = la.lease_id
             AND labr.asset_id = la.asset_id
             AND labr.year     = dd.year
           LIMIT 1),
          la.base_rent
        ) AS base_rent
      FROM public.lease_assets la
      JOIN public.leases l ON la.lease_id = l.lease_id
      WHERE la.asset_id = a.asset_id
        AND l.lease_start <= make_date(dd.year, dd.month, 1)
        AND (l.lease_end IS NULL
             OR l.lease_end >= make_date(dd.year, dd.month, 1))
      ORDER BY l.lease_start DESC
      LIMIT 1
    ) al ON true

    WHERE dd.is_future = false
     AND EXTRACT(DAY FROM dd.date)::int = 1
     AND (a.construction_year IS NULL OR a.construction_year <= dd.year)
    AND make_date(dd.year, dd.month, 1) >= a.start_of_management::date


    ON CONFLICT (asset_id, snapshot_month) DO UPDATE SET
      rent_due         = EXCLUDED.rent_due,
      rent_paid        = EXCLUDED.rent_paid,
      total_cost       = EXCLUDED.total_cost,
      asset_state      = EXCLUDED.asset_state,
      active_lease_id  = EXCLUDED.active_lease_id,
      active_tenant_id = EXCLUDED.active_tenant_id,
      active_base_rent = EXCLUDED.active_base_rent,
      updated_at       = now()
  `)

  const result = await (db as any).factAssetMonthlySnapshot.count()
  log.info(`fact_asset_monthly_snapshots: ${result} rows total`)
  return result
}

// ─── Phase 2 orchestrator ─────────────────────────────────────────────────────

export async function runPhase2(db: DbClient): Promise<Record<string, number>> {
  log.info('=== Phase 2: Facts ===')
  const counts = {
    fact_rent_billings:           await upsertFactRentBillings(db),
    fact_condo_payments:          await upsertFactCondoPayments(db),
    fact_asset_monthly_costs:     await upsertFactAssetMonthlyCosts(db),
    fact_asset_monthly_snapshots: await upsertFactAssetMonthlySnapshots(db),
  }
  log.info('=== Phase 2 complete ===')
  return counts
}