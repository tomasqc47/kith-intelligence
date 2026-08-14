// etl/phases/phase1-dimensions.ts
// Populates all six dashboard dimensions from the OLTP schema.
// All done via cross-schema SQL — no TypeScript object mapping needed.
// Each function returns the number of rows upserted.


import { prisma as oltpDb } from '@meridian/db'
import type { DbClient } from '../utils/types.js'

import { createLogger } from '../utils/logger.js'
import { resolveReferenceValue } from '../utils/types.js'

const log = createLogger('Phase1')

// ─── 1a. dim_dates ────────────────────────────────────────────────────────────
// Generated entirely — no OLTP source.
// Covers from 10 years back to 5 years forward.

export async function upsertDimDates(db: DbClient): Promise<number> {
  log.info('Upserting dim_dates...')

  const now   = new Date()
  const start = new Date(Date.UTC(now.getUTCFullYear() - 10, 0, 1))
  const end   = new Date(Date.UTC(now.getUTCFullYear() + 5, 11, 31))

  const days: {
    dateId:         number
    year:           number
    quarter:        number
    month:          number
    monthName:      string
    monthNamePt:    string
    yearMonth:      string
    monthStart:     Date
    date:           Date
    isFuture:       boolean
    isCurrentMonth: boolean
  }[] = []

  const monthNamesEn = ['January','February','March','April','May','June',
                        'July','August','September','October','November','December']
  const monthNamesPt = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho',
                        'Julho','Agosto','Setembro','Outubro','Novembro','Dezembro']

  let cur = new Date(start)
  while (cur <= end) {
    const y = cur.getUTCFullYear()
    const m = cur.getUTCMonth() + 1
    const d = cur.getUTCDate()
    days.push({
      dateId:         y * 10000 + m * 100 + d,
      year:           y,
      quarter:        Math.ceil(m / 3),
      month:          m,
      monthName:      monthNamesEn[m - 1],
      monthNamePt:    monthNamesPt[m - 1],
      yearMonth:      `${y}-${String(m).padStart(2, '0')}`,
      monthStart:     new Date(Date.UTC(y, m - 1, 1)),
      date:           new Date(Date.UTC(y, m - 1, d)),
      isFuture:       cur > now,
      isCurrentMonth: y === now.getUTCFullYear() && m === now.getUTCMonth() + 1,
    })
    cur = new Date(Date.UTC(cur.getUTCFullYear(), cur.getUTCMonth(), cur.getUTCDate() + 1))
  }

  let count = 0
  for (const row of days) {
    await (db as any).dimDate.upsert({
      where:  { dateId: row.dateId },
      create: row,
      update: {
        isFuture:       row.isFuture,
        isCurrentMonth: row.isCurrentMonth,
        monthStart:     row.monthStart,
        date:           row.date,
      },
    })
    count++
  }

  log.info(`dim_dates: ${count} rows upserted`)
  return count
}
// ─── 1b. dim_assets ───────────────────────────────────────────────────────────
// Joins: assets → asset_classes, developments, cost_centers,
//        asset_owners → owners (primary owner = highest % or first),
//        asset_amenities, energy_certificates, asset_documents (count)
// referenceValue resolved in TypeScript from the fallback chain.

export async function upsertDimAssets(db: DbClient): Promise<number> {
  log.info('Upserting dim_assets...')

  const assets = await (oltpDb as any).asset.findMany({
    include: {
      assetClass:        true,
      development:       true,
      costCenter:        true,
      assetOwners:       { include: { owner: true } },
      energyCertificate: true,
      documents:         true,
      amenities:         true,
      leaseAssets: {
        where: {
          lease: {
            OR: [
              { leaseEnd: null },
              { leaseEnd: { gte: new Date() } } // Onde o fim é maior ou igual a hoje
            ]
          },
        },
        include: {
          lease: {
            include: { tenant: true },
          },
        },
        take: 1,
        orderBy: { createdAt: 'desc' },
      },
    },
  })

 const now = new Date()

const rows = assets.map((a: any) => {
  const primaryOwner = a.assetOwners.sort(
    (x: any, y: any) =>
      (Number(y.ownershipPercentage) || 0) - (Number(x.ownershipPercentage) || 0)
  )[0]?.owner ?? null

  const activeLeaseAsset = a.leaseAssets[0] ?? null
  const tenant    = activeLeaseAsset?.lease?.tenant ?? null
  const docAvailableCount = a.documents.filter((d: any) => d.isAvailable).length
  const referenceValue = resolveReferenceValue(
    a.sellingPrice   ? Number(a.sellingPrice)   : null,
    a.appraisalValue ? Number(a.appraisalValue) : null,
    a.bookValue      ? Number(a.bookValue)      : null,
  )
  const am = a.amenities

  const data = {
    moaiCode:          a.moaiCode,
    company:           primaryOwner?.name ?? null,
    assetClassCode:    a.assetClassCode,
    assetClassName:    a.assetClass.namePt,
    propertyType:      a.propertyType,
    propertyUse:       a.propertyUse ?? null,
    state:             a.state,
    strategy:          a.strategy ?? null,
    latitude:          a.latitude ?? null,
    longitude:         a.longitude ?? null,
    developmentId:     a.developmentId ?? null,
    developmentName:   a.development?.name ?? null,
    lot:               a.lot ?? null,
    floor:             a.floor ?? null,
    streetAddress:     a.streetAddress ?? a.development?.streetAddress ?? null,
    postalCode:        a.postalCode ?? null,
    subRegion1:        a.development?.subRegion1 ?? null,
    subRegion2:        a.development?.subRegion2 ?? null,
    region:            a.development?.region ?? null,
    country:           a.development?.country ?? null,
    costCenterId:      a.costCenterId ?? null,
    costCenterCode:    a.costCenter?.code ?? null,
    costCenterName:    a.costCenter?.name ?? null,
    grossFloorAreaSqm: a.grossFloorAreaSqm ? Number(a.grossFloorAreaSqm) : null,
    netAreaSqm:        a.netAreaSqm        ? Number(a.netAreaSqm)        : null,
    landAreaSqm:       a.landAreaSqm       ? Number(a.landAreaSqm)       : null,
    constructionYear:  a.constructionYear  ?? null,
    bookValue:         a.bookValue      ? Number(a.bookValue)      : null,
    appraisalValue:    a.appraisalValue ? Number(a.appraisalValue) : null,
    appraisalDate:     a.appraisalDate  ?? null,
    sellingPrice:      a.sellingPrice   ? Number(a.sellingPrice)   : null,
    taxableValue:      a.taxableValue   ? Number(a.taxableValue)   : null,
    annualImiValue:    a.annualImiValue ? Number(a.annualImiValue) : null,
    annualInsurance:   a.annualInsurance ? Number(a.annualInsurance) : null,
    annualMaintenance: a.annualMaintenanceCost ? Number(a.annualMaintenanceCost) : null,
    monthlyCondoCost:  a.monthlyCondoCost ? Number(a.monthlyCondoCost) : null,
    impairments:       a.impairments    ? Number(a.impairments)    : null,
    referenceValue,
    okToSell:           a.okToSell          ?? null,
    financingGuarantee: a.financingGuarantee,
    hasGarage:          am?.garage          ?? false,
    hasParkingSpot:     am?.parkingSpot     ?? false,
    hasAirConditioning: am?.airConditioning ?? false,
    hasSolarPanels:     am?.solarPanels     ?? false,
    hasHeatPump:        am?.heatPump        ?? false,
    hasWallbox:         am?.wallbox         ?? false,
    hasBalcony:         am?.balcony         ?? false,
    hasTerrace:         am?.terrace         ?? false,
    hasEquippedKitchen: am?.equippedKitchen ?? false,
    hasCentralHeating:  am?.centralHeating  ?? false,
    hasCctv:            am?.cctv            ?? false,
    hasDoorman:         am?.doorman         ?? false,
    hasHomeAutomation:  am?.homeAutomation  ?? false,
    docAvailableCount,
    energyClass:        a.energyCertificate?.class ?? null,
    primaryOwnerCode:   primaryOwner?.code ?? null,
    primaryOwnerName:   primaryOwner?.name ?? null,
    tenantId:           tenant?.tenantId   ?? null,
    tenantName:         tenant?.name        ?? null,
    startOfManagement: a.startOfManagement ?? null, 
  }

  return { assetId: a.assetId, data }
})

const BATCH_SIZE = 50
for (let i = 0; i < rows.length; i += BATCH_SIZE) {
  const batch = rows.slice(i, i + BATCH_SIZE)
  await Promise.all(
    batch.map(({ assetId, data }: { assetId: number, data: any }) =>
      (db as any).dimAsset.upsert({
        where:  { assetId },
        create: { assetId, ...data },
        update: data,
      })
    )
  )
  log.info(`dim_assets: upserted ${Math.min(i + BATCH_SIZE, rows.length)}/${rows.length}`)
}

const count = rows.length
  log.info(`dim_assets: ${count} rows upserted`)
  return count
}

// ─── 1c. dim_tenants ──────────────────────────────────────────────────────────

export async function upsertDimTenants(db: DbClient): Promise<number> {
  log.info('Upserting dim_tenants...')

  await (db as any).$executeRawUnsafe(`
    INSERT INTO dashboard.dim_tenants (tenant_id, name, sap_client_id, email, phone, updated_at)
    SELECT
      t.tenant_id,
      t.name,
      t.sap_client_id,
      t.email,
      t.phone,
      now()
    FROM public.tenants t
    ON CONFLICT (tenant_id) DO UPDATE SET
      name          = EXCLUDED.name,
      sap_client_id = EXCLUDED.sap_client_id,
      email         = EXCLUDED.email,
      phone         = EXCLUDED.phone,
      updated_at    = now()
  `)

  const result = await (db as any).dimTenant.count()
  log.info(`dim_tenants: ${result} rows total`)
  return result
}

// ─── 1d. dim_developments ─────────────────────────────────────────────────────

export async function upsertDimDevelopments(db: DbClient): Promise<number> {
  log.info('Upserting dim_developments...')

  await (db as any).$executeRawUnsafe(`
    INSERT INTO dashboard.dim_developments (
      development_id, name, street_address,
      sub_region_1, sub_region_2, region, country, updated_at
    )
    SELECT
      development_id, name, street_address,
      sub_region_1, sub_region_2, region, country,
      now()
    FROM public.developments
    ON CONFLICT (development_id) DO UPDATE SET
      name          = EXCLUDED.name,
      street_address = EXCLUDED.street_address,
      sub_region_1  = EXCLUDED.sub_region_1,
      sub_region_2  = EXCLUDED.sub_region_2,
      region        = EXCLUDED.region,
      country       = EXCLUDED.country,
      updated_at    = now()
  `)

  const result = await (db as any).dimDevelopment.count()
  log.info(`dim_developments: ${result} rows total`)
  return result
}

// ─── 1e. dim_cost_centers ─────────────────────────────────────────────────────

export async function upsertDimCostCenters(db: DbClient): Promise<number> {
  log.info('Upserting dim_cost_centers...')

  await (db as any).$executeRawUnsafe(`
    INSERT INTO dashboard.dim_cost_centers (
      cost_center_id, code, name, annual_budget, updated_at
    )
    SELECT
      cost_center_id, code, name, annual_budget, now()
    FROM public.cost_centers
    ON CONFLICT (cost_center_id) DO UPDATE SET
      code          = EXCLUDED.code,
      name          = EXCLUDED.name,
      annual_budget = EXCLUDED.annual_budget,
      updated_at    = now()
  `)

  const result = await (db as any).dimCostCenter.count()
  log.info(`dim_cost_centers: ${result} rows total`)
  return result
}

// ─── 1f. dim_condominiums ─────────────────────────────────────────────────────

export async function upsertDimCondominiums(db: DbClient): Promise<number> {
  log.info('Upserting dim_condominiums...')

  await (db as any).$executeRawUnsafe(`
    INSERT INTO dashboard.dim_condominiums (
      condo_id, name, nif, email, phone, updated_at
    )
    SELECT
      condo_id, name, nif, email, phone, now()
    FROM public.condominiums
    ON CONFLICT (condo_id) DO UPDATE SET
      name       = EXCLUDED.name,
      nif        = EXCLUDED.nif,
      email      = EXCLUDED.email,
      phone      = EXCLUDED.phone,
      updated_at = now()
  `)

  const result = await (db as any).dimCondominium.count()
  log.info(`dim_condominiums: ${result} rows total`)
  return result
}

// ─── Phase 1 orchestrator ─────────────────────────────────────────────────────

export async function runPhase1(db: DbClient): Promise<Record<string, number>> {
  log.info('=== Phase 1: Dimensions ===')
  const counts = {
    dim_dates:        await upsertDimDates(db),
    dim_assets:       await upsertDimAssets(db),
    dim_tenants:      await upsertDimTenants(db),
    dim_developments: await upsertDimDevelopments(db),
    dim_cost_centers: await upsertDimCostCenters(db),
    dim_condominiums: await upsertDimCondominiums(db),
  }
  log.info('=== Phase 1 complete ===')
  return counts
}

