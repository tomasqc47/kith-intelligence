import { prisma } from '@kith/db'
import type {
  MappedOwner,
  MappedCostCenter,
  MappedDevelopment,
  MappedAsset,
} from './types.js'

// ─── MAIN IMPORT FUNCTION ─────────────────────────────────────────────────────
// Receives the four clean arrays from map-rows.ts and writes them
// to the database in the correct order.
//
// Order matters because of foreign keys:
//   owners first          → developments need owner IDs
//   cost centers second   → assets need cost center IDs
//   developments third    → assets need development IDs
//   assets last           → depend on all three above

  export async function importToDb(data: {
    owners: MappedOwner[]
    costCenters: MappedCostCenter[]
    developments: MappedDevelopment[]
    assets: MappedAsset[]
  }): Promise<{
    ownersProcessed: number
    costCentersProcessed: number
    developmentsProcessed: number
    assetsProcessed: number
  }> {
  // ── STEP 1: OWNERS ──────────────────────────────────────────────────────────
  // Upsert — if the owner code already exists, update the name.
  // If it doesn't exist, create it.
  for (const owner of data.owners) {
    await prisma.owner.upsert({
      where: { code: owner.code },
      update: { name: owner.name },
      create: { code: owner.code, name: owner.name },
    })
  }

  // ── STEP 2: COST CENTERS ────────────────────────────────────────────────────
  for (const cc of data.costCenters) {
    await prisma.costCenter.upsert({
      where: { code: cc.code },
      update: { name: cc.name },
      create: { code: cc.code, name: cc.name },
    })
  }

  // ── STEP 3: DEVELOPMENTS ────────────────────────────────────────────────────
  // Developments need the owner's database ID, not just the code.
  // So we look up each owner by code first to get their real ID.
  for (const dev of data.developments) {
    // Find the owner's real database ID from the code
    let ownerId: bigint | undefined

    if (dev.ownerCode) {
      const owner = await prisma.owner.findUnique({
        where: { code: dev.ownerCode },
        select: { ownerId: true },
      })
      ownerId = owner?.ownerId
    }

    await prisma.development.upsert({
      where: { name: dev.name },
      update: {
        ownerId: ownerId ?? null,
        latitude: dev.latitude ?? null,
        longitude: dev.longitude ?? null,
        googleMapsUrl: dev.googleMapsUrl ?? null,
      },
      create: {
        name: dev.name,
        ownerId: ownerId ?? null,
        latitude: dev.latitude ?? null,
        longitude: dev.longitude ?? null,
        googleMapsUrl: dev.googleMapsUrl ?? null,
      },
    })
  }

  // ── STEP 4: ASSETS ──────────────────────────────────────────────────────────
  // Assets need owner ID, cost center ID, and development ID —
  // all resolved from codes/names before writing.

  for (const asset of data.assets) {
    // Resolve owner ID — required field, already guaranteed to exist
    // because we upserted owners in step 1
    const owner = await prisma.owner.findUnique({
      where: { code: asset.ownerCode },
      select: { ownerId: true },
    })

    if (!owner) {
      // This should never happen but we guard against it anyway
      throw new Error(`Owner with code "${asset.ownerCode}" not found for asset "${asset.moaiCode}"`)
    }

    // Resolve optional cost center ID
    let costCenterId: bigint | undefined
    if (asset.costCenterCode) {
      const cc = await prisma.costCenter.findUnique({
        where: { code: asset.costCenterCode },
        select: { costCenterId: true },
      })
      costCenterId = cc?.costCenterId
    }

    // Resolve optional development ID
    let developmentId: bigint | undefined
    if (asset.developmentName) {
      const dev = await prisma.development.findUnique({
        where: { name: asset.developmentName },
        select: { developmentId: true },
      })
      developmentId = dev?.developmentId
    }

    // Resolve asset class — create it if it doesn't exist yet
    // so the import never fails on an unknown class code
    await prisma.assetClass.upsert({
      where: { code: asset.assetClassCode },
      update: {},
      create: {
        code: asset.assetClassCode,
        namePt: asset.assetClassCode,
        nameEn: asset.assetClassCode,
      },
    })

    // Build the shared data object — used by both create and update
    // to avoid repeating every field twice
    const assetData = {
      assetClassCode:          asset.assetClassCode,
      propertyType:            asset.propertyType as any,
      state:                   asset.state as any,
      ownerId:                 owner.ownerId,
      costCenterId:            costCenterId ?? null,
      developmentId:           developmentId ?? null,
      lot:                     asset.lot ?? null,
      floor:                   asset.floor ?? null,
      streetAddress:           asset.streetAddress ?? null,
      postalCode:              asset.postalCode ?? null,
      country:                 asset.country ?? 'PT',
      region:                  asset.region ?? null,
      subRegion1:              asset.subRegion1 ?? null,
      subRegion2:              asset.subRegion2 ?? null,
      latitude:                asset.latitude ?? null,
      longitude:               asset.longitude ?? null,
      googleMapsUrl:           asset.googleMapsUrl ?? null,
      grossFloorAreaSqm:       asset.grossFloorAreaSqm ?? null,
      propertyTaxRecord:       asset.propertyTaxRecord ?? null,
      taxableValue:            asset.taxableValue ?? null,
      annualImiValue:          asset.annualImiValue ?? null,
      imiTaxRate:              asset.imiTaxRate ?? null,
      imiInstallments:         asset.imiInstallments ?? null,
      bookValue:               asset.bookValue ?? null,
      sellingPrice:            asset.sellingPrice ?? null,
      impairments:             asset.impairments ?? null,
      monthlyCondoCost:        asset.monthlyCondoCost ?? null,
      annualInsurance:         asset.annualInsurance ?? null,
      annualMaintenanceCost:   asset.annualMaintenanceCost ?? null,
      propertyUse:             asset.propertyUse ?? null,
      description:             asset.description ?? null,
      observations:            asset.observations ?? null,
      financingGuarantee:      asset.financingGuarantee ?? false,
      currency:                asset.currency ?? 'EUR',
    }

    await prisma.asset.upsert({
      where: { moaiCode: asset.moaiCode },
      update: assetData,
      create: { moaiCode: asset.moaiCode, ...assetData },
    })
  }

  return {
    ownersProcessed:      data.owners.length,
    costCentersProcessed: data.costCenters.length,
    developmentsProcessed: data.developments.length,
    assetsProcessed:      data.assets.length,
  }
}