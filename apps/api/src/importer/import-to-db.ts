import { prisma } from '@meridian/db'
import { Prisma, type PropertyType, type AssetState, type AssetDocumentType, type LeaseDocumentType } from '@meridian/db'
import type {
  MappedOwner,
  MappedCostCenter,
  MappedDevelopment,
  MappedAsset,
  MappedAssetOwner,
  MappedAssetAppraisal,
  MappedEnergyCertificate,
  MappedAssetDocument,
  MappedAssetAmenity,
  MappedCondominium,
  MappedCondoAsset,
  MappedTenant,
  MappedLease,
  MappedLeaseAsset,
  MappedLeaseDocument,
  MappedLeaseAssetBaseRent,
  MappedRentBilling,
} from './types.js'

export interface ImportToDbResult {
  ownersProcessed:              number
  costCentersProcessed:         number
  developmentsProcessed:        number
  condominiumsProcessed:        number
  assetsProcessed:              number
  assetOwnersProcessed:         number
  appraisalsProcessed:          number
  energyCertificatesProcessed:  number
  assetDocumentsProcessed:      number
  assetAmenitiesProcessed:      number
  tenantsProcessed:             number
  leasesProcessed:              number
  leaseAssetsProcessed:         number
  leaseAssetBaseRentsProcessed: number
  leaseDocumentsProcessed:      number
  rentBillingsProcessed:        number
}

async function findLeaseByIdentity(tenantId: bigint, assetId: bigint, leaseStart: Date) {
  const connection = await prisma.leaseAsset.findFirst({
    where: {
      assetId,
      lease: { tenantId, leaseStart }
    },
    select: { leaseId: true }
  });
  return connection?.leaseId;
}

function toUtcMidnight(date: Date): Date {
  return new Date(Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
  ))
}

export async function importToDb(data: {
  owners:               MappedOwner[]
  costCenters:          MappedCostCenter[]
  developments:         MappedDevelopment[]
  condominiums?:        MappedCondominium[]
  assets:               MappedAsset[]
  assetOwners:          MappedAssetOwner[]
  appraisals?:          MappedAssetAppraisal[]
  energyCertificates?:  MappedEnergyCertificate[]
  assetDocuments?:      MappedAssetDocument[]
  assetAmenities?:      MappedAssetAmenity[]
  condoAssets?:         MappedCondoAsset[]
  tenants?:             MappedTenant[]
  leases?:              MappedLease[]
  leaseAssets?:         MappedLeaseAsset[]
  leaseAssetBaseRents?: MappedLeaseAssetBaseRent[]
  leaseDocuments?:      MappedLeaseDocument[]
  rentBillings?:        MappedRentBilling[]
}): Promise<ImportToDbResult> {

  // ── STEP 1: OWNERS ──────────────────────────────────────────────────────────
  // One transaction, all owners at once
  await prisma.$transaction(
    data.owners.map(owner =>
      prisma.owner.upsert({
        where:  { code: owner.code },
        update: { name: owner.name },
        create: { code: owner.code, name: owner.name },
      })
    )
  )

  // ── STEP 2: COST CENTERS ────────────────────────────────────────────────────
  await prisma.$transaction(
    data.costCenters.map(cc =>
      prisma.costCenter.upsert({
        where:  { code: cc.code },
        update: { name: cc.name },
        create: { code: cc.code, name: cc.name },
      })
    )
  )

  // ── STEP 3: DEVELOPMENTS ────────────────────────────────────────────────────
  await prisma.$transaction(
    data.developments.map(dev => {
      const devCreate: Prisma.DevelopmentCreateInput = {
        name:          dev.name,
        streetAddress: dev.streetAddress ?? null,
        subRegion1:    dev.subRegion1    ?? null,
        subRegion2:    dev.subRegion2    ?? null,
        region:        dev.region        ?? null,
        country:       dev.country       ?? 'PT',
      }
      const devUpdate: Prisma.DevelopmentUpdateInput = {
        streetAddress: dev.streetAddress ?? null,
        subRegion1:    dev.subRegion1    ?? null,
        subRegion2:    dev.subRegion2    ?? null,
        region:        dev.region        ?? null,
        country:       dev.country       ?? 'PT',
      }
      return prisma.development.upsert({
        where:  { name: dev.name },
        update: devUpdate,
        create: devCreate,
      })
    })
  )

  // ── STEP 4: CONDOMINIUMS ────────────────────────────────────────────────────
  // Condominiums have two paths (with/without nif) so we handle them in one
  // transaction but build the operations first
  const condoOps: Prisma.PrismaPromise<any>[] = []
  for (const condo of data.condominiums ?? []) {
    const condoUpdate: Prisma.CondominiumUpdateInput = {
      name:  condo.name,
      email: condo.email ?? null,
      phone: condo.phone ?? null,
    }
    if (condo.nif) {
      condoOps.push(
        prisma.condominium.upsert({
          where:  { nif: condo.nif },
          update: condoUpdate,
          create: { name: condo.name, nif: condo.nif, email: condo.email ?? null, phone: condo.phone ?? null },
        })
      )
    }
    // condos without nif are handled after the transaction via findFirst — kept sequential
    // since they're rare and need a read before write
  }
  if (condoOps.length > 0) await prisma.$transaction(condoOps)

  // Handle nif-less condos sequentially (rare case)
  for (const condo of (data.condominiums ?? []).filter(c => !c.nif)) {
    const existing = await prisma.condominium.findFirst({ where: { name: condo.name } })
    if (!existing) {
      await prisma.condominium.create({
        data: { name: condo.name, email: condo.email ?? null, phone: condo.phone ?? null },
      })
    } else {
      await prisma.condominium.update({
        where: { condoId: existing.condoId },
        data:  { name: condo.name, email: condo.email ?? null, phone: condo.phone ?? null },
      })
    }
  }

  // ── STEP 5: BUILD LOOKUP MAPS (one query each, not one per asset) ────────────
  // Fetch all cost centers and developments in two queries instead of N queries
  const [allCostCenters, allDevelopments, allAssetClasses] = await Promise.all([
    prisma.costCenter.findMany({ select: { code: true, costCenterId: true } }),
    prisma.development.findMany({ select: { name: true, developmentId: true } }),
    prisma.assetClass.findMany({ select: { code: true } }),
  ])

  const costCenterMap  = new Map(allCostCenters.map(cc  => [cc.code, cc.costCenterId]))
  const developmentMap = new Map(allDevelopments.map(dev => [dev.name, dev.developmentId]))
  const assetClassSet  = new Set(allAssetClasses.map(ac  => ac.code))

  // ── STEP 5.5: ASSET CLASSES ─────────────────────────────────────────────────
  // Only upsert classes that don't exist yet
  const newAssetClasses = [...new Set(data.assets.map(a => a.assetClassCode))]
    .filter(code => !assetClassSet.has(code))

  if (newAssetClasses.length > 0) {
    await prisma.$transaction(
      newAssetClasses.map(code =>
        prisma.assetClass.upsert({
          where:  { code },
          update: {},
          create: { code, namePt: code, nameEn: code },
        })
      )
    )
  }

  // ── STEP 6: ASSETS ──────────────────────────────────────────────────────────
  // Build all upserts using the in-memory maps — zero extra queries
  await prisma.$transaction(
    data.assets.map(asset => {
      const costCenterId  = asset.costCenterCode  ? (costCenterMap.get(asset.costCenterCode)   ?? null) : null
      const developmentId = asset.developmentName ? (developmentMap.get(asset.developmentName) ?? null) : null

      const assetCreate: Prisma.AssetUncheckedCreateInput = {
        moaiCode:              asset.moaiCode,
        assetClassCode:        asset.assetClassCode,
        propertyType:          asset.propertyType as PropertyType,
        state:                 asset.state        as AssetState,
        propertyUse:           asset.propertyUse           ?? null,
        strategy:              asset.strategy              ?? null,
        costCenterId,
        developmentId,
        lot:                   asset.lot                   ?? null,
        floor:                 asset.floor                 ?? null,
        streetAddress:         asset.streetAddress         ?? null,
        postalCode:            asset.postalCode            ?? null,
        latitude:              asset.latitude              ?? null,
        longitude:             asset.longitude             ?? null,
        googleMapsUrl:         asset.googleMapsUrl         ?? null,
        grossFloorAreaSqm:     asset.grossFloorAreaSqm     ?? null,
        landAreaSqm:           asset.landAreaSqm           ?? null,
        coveredAreaSqm:        asset.coveredAreaSqm        ?? null,
        uncoveredAreaSqm:      asset.uncoveredAreaSqm      ?? null,
        footprintAreaSqm:      asset.footprintAreaSqm      ?? null,
        netAreaSqm:            asset.netAreaSqm            ?? null,
        constructionYear:      asset.constructionYear      ?? null,
        okToSell:              asset.okToSell              ?? null,
        propertyTaxRecord:     asset.propertyTaxRecord     ?? null,
        previousTaxRegNumber:  asset.previousTaxRegNumber  ?? null,
        taxableValue:          asset.taxableValue          ?? null,
        annualImiValue:        asset.annualImiValue        ?? null,
        imiTaxRate:            asset.imiTaxRate            ?? null,
        imiInstallments:       asset.imiInstallments       ?? null,
        bookValue:             asset.bookValue             ?? null,
        appraisalValue:        asset.appraisalValue        ?? null,
        appraisalDate:         asset.appraisalDate         ?? null,
        sellingPrice:          asset.sellingPrice          ?? null,
        impairments:           asset.impairments           ?? null,
        currency:              asset.currency              ?? 'EUR',
        monthlyCondoCost:      asset.monthlyCondoCost      ?? null,
        annualInsurance:       asset.annualInsurance       ?? null,
        annualMaintenanceCost: asset.annualMaintenanceCost ?? null,
        financingGuarantee:    asset.financingGuarantee    ?? false,
        description:           asset.description           ?? null,
        observations:          asset.observations          ?? null,
        startOfManagement:     asset.startOfManagement
      }
      const { moaiCode: _omit, ...assetUpdate } = assetCreate

      return prisma.asset.upsert({
        where:  { moaiCode: asset.moaiCode },
        update: assetUpdate,
        create: assetCreate,
      })
    })
  )

  // ── STEP 6.5: BUILD ASSET ID MAP ────────────────────────────────────────────
  // One query to get all asset IDs — reused in all downstream steps
  const moaiCodes  = data.assets.map(a => a.moaiCode)
  const allAssets  = await prisma.asset.findMany({
    where:  { moaiCode: { in: moaiCodes } },
    select: { moaiCode: true, assetId: true },
  })
  const assetIdMap = new Map(allAssets.map(a => [a.moaiCode, a.assetId]))

  // ── STEP 7: ASSET OWNERS ────────────────────────────────────────────────────
  // One query to get all owner IDs
  const allOwners   = await prisma.owner.findMany({ select: { code: true, ownerId: true } })
  const ownerIdMap  = new Map(allOwners.map(o => [o.code, o.ownerId]))

  const assetOwnerOps: Prisma.PrismaPromise<any>[] = []
  for (const ao of data.assetOwners) {
    const assetId = assetIdMap.get(ao.assetMoaiCode)
    const ownerId = ownerIdMap.get(ao.ownerCode)
    if (!assetId || !ownerId) continue
    assetOwnerOps.push(
      prisma.assetOwner.upsert({
        where:  { assetId_ownerId: { assetId, ownerId } },
        update: { ownershipPercentage: ao.ownershipPercentage ?? null },
        create: { assetId, ownerId, ownershipPercentage: ao.ownershipPercentage ?? null },
      })
    )
  }
  if (assetOwnerOps.length > 0) await prisma.$transaction(assetOwnerOps)

  // ── STEP 8: APPRAISALS ──────────────────────────────────────────────────────
  const appraisalOps: Prisma.PrismaPromise<any>[] = []
  for (const appraisal of data.appraisals ?? []) {
    const assetId = assetIdMap.get(appraisal.assetMoaiCode)
    if (!assetId) continue
    const appraisalCreate: Prisma.AssetAppraisalUncheckedCreateInput = {
      assetId,
      appraisedValue: appraisal.appraisedValue,
      appraisalYear:  appraisal.appraisalYear,
      appraisalDate:  appraisal.appraisalDate ? new Date(appraisal.appraisalDate) : null,
      appraiser:      appraisal.appraiser ?? null,
    }
    const { assetId: _a, appraisalYear: _y, ...appraisalUpdate } = appraisalCreate
    appraisalOps.push(
      prisma.assetAppraisal.upsert({
        where:  { assetId_appraisalYear: { assetId, appraisalYear: appraisal.appraisalYear } },
        update: appraisalUpdate,
        create: appraisalCreate,
      })
    )
  }
  if (appraisalOps.length > 0) await prisma.$transaction(appraisalOps)

  // ── STEP 9: ENERGY CERTIFICATES ─────────────────────────────────────────────
  const certOps: Prisma.PrismaPromise<any>[] = []
  for (const cert of data.energyCertificates ?? []) {
    const assetId = assetIdMap.get(cert.assetMoaiCode)
    if (!assetId) continue
    const normalisedClass = normaliseEnergyClass(cert.class)
    if (!normalisedClass) continue
    const certCreate: Prisma.EnergyCertificateUncheckedCreateInput = {
      assetId,
      reference:  cert.reference,
      class:      normalisedClass,
      validUntil: new Date(cert.validUntil),
      issuedOn:   cert.issuedOn ? new Date(cert.issuedOn) : null,
    }
    const { assetId: _a, ...certUpdate } = certCreate
    certOps.push(
      prisma.energyCertificate.upsert({
        where:  { assetId },
        update: certUpdate,
        create: certCreate,
      })
    )
  }
  if (certOps.length > 0) await prisma.$transaction(certOps)

  // ── STEP 10: ASSET DOCUMENTS ────────────────────────────────────────────────
  const docOps: Prisma.PrismaPromise<any>[] = []
  for (const doc of data.assetDocuments ?? []) {
    const assetId = assetIdMap.get(doc.assetMoaiCode)
    if (!assetId) continue
    const docCreate: Prisma.AssetDocumentUncheckedCreateInput = {
      assetId,
      docType:     doc.docType as AssetDocumentType,
      isAvailable: doc.isAvailable,
      fileUrl:     doc.fileUrl ?? null,
      notes:       doc.notes   ?? null,
    }
    const { assetId: _a, docType: _d, ...docUpdate } = docCreate
    docOps.push(
      prisma.assetDocument.upsert({
        where:  { assetId_docType: { assetId, docType: doc.docType as any } },
        update: docUpdate,
        create: docCreate,
      })
    )
  }
  if (docOps.length > 0) await prisma.$transaction(docOps)

  // ── STEP 11: ASSET AMENITIES ────────────────────────────────────────────────
  const amenityOps: Prisma.PrismaPromise<any>[] = []
  for (const amenity of data.assetAmenities ?? []) {
    const assetId = assetIdMap.get(amenity.assetMoaiCode)
    if (!assetId) continue
    const amenityCreate: Prisma.AssetAmenityUncheckedCreateInput = {
      assetId,
      balcony:         amenity.balcony         ?? false,
      office:          amenity.office          ?? false,
      laundry:         amenity.laundry         ?? false,
      terrace:         amenity.terrace         ?? false,
      garage:          amenity.garage          ?? false,
      parkingSpot:     amenity.parkingSpot     ?? false,
      suites:          amenity.suites          ?? null,
      condoRoom:       amenity.condoRoom       ?? false,
      waterHeater:     amenity.waterHeater     ?? false,
      solarPanels:     amenity.solarPanels     ?? false,
      autoGate:        amenity.autoGate        ?? false,
      heatPump:        amenity.heatPump        ?? false,
      wallbox:         amenity.wallbox         ?? false,
      centralHeating:  amenity.centralHeating  ?? false,
      airConditioning: amenity.airConditioning ?? false,
      equippedKitchen: amenity.equippedKitchen ?? false,
      doorman:         amenity.doorman         ?? false,
      cctv:            amenity.cctv            ?? false,
      homeAutomation:  amenity.homeAutomation  ?? false,
    }
    const { assetId: _a, ...amenityUpdate } = amenityCreate
    amenityOps.push(
      prisma.assetAmenity.upsert({
        where:  { assetId },
        update: amenityUpdate,
        create: amenityCreate,
      })
    )
  }
  if (amenityOps.length > 0) await prisma.$transaction(amenityOps)

  // ── STEP 12: CONDO ASSETS ───────────────────────────────────────────────────
  const allCondos  = await prisma.condominium.findMany({ select: { nif: true, name: true, condoId: true } })
const condoIdMap = new Map<string, bigint>([
  ...allCondos.filter(c => c.nif).map(c => [c.nif!, c.condoId] as [string, bigint]),
  ...allCondos.map(c => [c.name, c.condoId] as [string, bigint]),
])

  const condoAssetOps: Prisma.PrismaPromise<any>[] = []
  for (const ca of data.condoAssets ?? []) {
    const assetId = assetIdMap.get(ca.assetMoaiCode)
    const condoId = ca.condoNif ? condoIdMap.get(ca.condoNif) : undefined
    if (!assetId || !condoId) continue
    const caCreate: Prisma.CondoAssetUncheckedCreateInput = {
      condoId,
      assetId,
      quota:              ca.quota              ?? null,
      reserveFundMonthly: ca.reserveFundMonthly ?? null,
      totalMonthlyFee:    ca.totalMonthlyFee    ?? null,
      currency:           ca.currency           ?? 'EUR',
    }
    const { condoId: _c, assetId: _a, ...caUpdate } = caCreate
    condoAssetOps.push(
      prisma.condoAsset.upsert({
        where:  { condoId_assetId: { condoId, assetId } },
        update: caUpdate,
        create: caCreate,
      })
    )
  }
  if (condoAssetOps.length > 0) await prisma.$transaction(condoAssetOps)
// STEP 13: TENANTS
const tenantIdMap = new Map<string, bigint>()

const tenantsWithSap    = (data.tenants ?? []).filter(t =>  t.sapClientId)
const tenantsWithoutSap = (data.tenants ?? []).filter(t => !t.sapClientId)

// sapClientId tenants — check by name first. If we upsert straight on
// sapClientId, a tenant previously imported without one gets a second,
// disconnected row instead of being enriched.
for (const tenant of tenantsWithSap) {
  const bySap = await prisma.tenant.findUnique({ where: { sapClientId: tenant.sapClientId! } })
  let tenantId: bigint

  if (bySap) {
    await prisma.tenant.update({
      where: { tenantId: bySap.tenantId },
      data:  { name: tenant.name, email: tenant.email ?? null, phone: tenant.phone ?? null },
    })
    tenantId = bySap.tenantId
  } else {
    const byName = await prisma.tenant.findFirst({
      where: { sapClientId: null, name: { equals: tenant.name.trim(), mode: 'insensitive' } },
    })
    if (byName) {
      const updated = await prisma.tenant.update({
        where: { tenantId: byName.tenantId },
        data:  { sapClientId: tenant.sapClientId, email: tenant.email ?? null, phone: tenant.phone ?? null },
      })
      tenantId = updated.tenantId
    } else {
      const created = await prisma.tenant.create({
        data: { name: tenant.name, sapClientId: tenant.sapClientId, email: tenant.email ?? null, phone: tenant.phone ?? null },
      })
      tenantId = created.tenantId
    }
  }
  tenantIdMap.set(tenant.sapClientId!, tenantId)
}

// Tenants without SAP ID — match by normalized name only.
for (const tenant of tenantsWithoutSap) {
  const normName = tenant.name.trim()
  const existing = await prisma.tenant.findFirst({
    where: { name: { equals: normName, mode: 'insensitive' } },
    select: { tenantId: true },
  })
  let tenantId: bigint
  if (existing) {
    await prisma.tenant.update({ where: { tenantId: existing.tenantId }, data: { email: tenant.email ?? null, phone: tenant.phone ?? null } })
    tenantId = existing.tenantId
  } else {
    const created = await prisma.tenant.create({ data: { name: tenant.name, email: tenant.email ?? null, phone: tenant.phone ?? null } })
    tenantId = created.tenantId
  }
  tenantIdMap.set(normName.toUpperCase(), tenantId)
}
  // ── STEP 14: LEASES ─────────────────────────────────────────────────────────
  //
  // This step has three phases:
  //
  //   14A — Upsert all leases exactly as declared in the spreadsheet.
  //          AUTO-* codes get their own rows; real codes get their own rows.
  //          No merging here — we don't know yet which AUTOs need to go away.
  //
  //   14B — Merge pass. After all leases exist in the DB, we look for AUTO-*
  //          leases whose asset now belongs to a real-code lease (because the
  //          team filled in the code this time). We move all child records
  //          (LeaseAsset, RentBilling, LeaseAssetBaseRent) from the AUTO lease
  //          to the real lease in one atomic transaction per asset.
  //
  //   14C — Zombie cleanup. Delete AUTO-* leases that have no assets left after
  //          the merge pass. This runs BEFORE Step 15 writes new LeaseAsset rows,
  //          but that is safe because:
  //          (a) we only delete AUTO-* rows, never real-code rows
  //          (b) the leaseIdMap already points to the real lease for every key
  //              that was merged, so Step 15 will write to the correct lease
  //
  // The reason 14A, 14B, and 14C are three separate passes instead of one loop:
  //
  //   In a single loop, when we process asset EME.1 we create lease L19. Then
  //   when we process EME.2 we try to find a real-code lease to merge into —
  //   but L19 may not have a LeaseAsset for EME.2 yet (Step 15 hasn't run).
  //   By splitting into phases, all leases are guaranteed to exist before the
  //   merge pass runs, and all merges are done before the zombie cleanup runs.
 
  const leaseIdMap = new Map<string, bigint>()
 
  // ── 14A: UPSERT PASS ───────────────────────────────────────────────────────
  // Identical to what was already working. No changes to this block.
 
  const leaseOpsInput = (data.leases ?? []).map(lease => {
    const tenantKey = lease.tenantKey
    if (!tenantKey) return null
    const tenantId = tenantIdMap.get(tenantKey)
    if (!tenantId) return null
    const normalisedTermType = normaliseLeaseTermType(lease.termType)
    if (!normalisedTermType) return null
 
    // Use toUtcMidnight here for the same reason as map-rows.ts: the Date object
    // stored in MappedLease.leaseStart was already normalised to UTC midnight in
    // map-rows.ts, but going through JSON serialisation (if the data travels over
    // the wire) or a Date constructor can introduce offset again. Being explicit
    // here costs nothing and prevents a class of silent bugs.
    const leaseStart = toUtcMidnight(lease.leaseStart)
 
    return { lease, tenantId, normalisedTermType, leaseStart, tenantKey }
  }).filter(Boolean) as NonNullable<{
    lease: MappedLease; tenantId: bigint; normalisedTermType: string;
    leaseStart: Date; tenantKey: string
  }[]>
 
  const upsertedLeases = await prisma.$transaction(
    leaseOpsInput.map(({ lease, tenantId, normalisedTermType, leaseStart }) => {
      const leaseCreate: Prisma.LeaseUncheckedCreateInput = {
        tenantId,
        contractCode:      lease.contractCode      ?? '',
        leaseStart,
        leaseEnd:          lease.leaseEnd ? toUtcMidnight(lease.leaseEnd) : null,
        termType:          normalisedTermType as any,
        initialTermMonths: lease.initialTermMonths ?? null,
        renewalTermMonths: lease.renewalTermMonths ?? null,
        breakTermMonths:   lease.breakTermMonths   ?? null,
        termsDescription:  lease.termsDescription  ?? null,
        depositAmount:     lease.depositAmount      ?? null,
        notes:             lease.notes              ?? null,
      }
      const { tenantId: _t, contractCode: _c, leaseStart: _ls, ...leaseUpdate } = leaseCreate
      return prisma.lease.upsert({
        where: {
          tenantId_contractCode_leaseStart: {
            tenantId,
            contractCode: lease.contractCode ?? '',
            leaseStart,
          },
        },
        update: leaseUpdate,
        create: leaseCreate,
      })
    })
  )
 
  for (let i = 0; i < upsertedLeases.length; i++) {
    const { tenantKey, lease, leaseStart } = leaseOpsInput[i]
    const leaseKey = `${lease.contractCode ?? ''}|${tenantKey}|${leaseStart.toISOString()}`
    leaseIdMap.set(leaseKey, upsertedLeases[i].leaseId)
  }
 
  // ── 14B: MERGE PASS ────────────────────────────────────────────────────────
  //
  // Find every AUTO-* lease that still exists for tenants we just processed.
  // For each asset attached to that AUTO lease, check whether this import
  // declares the same asset under a real contract code. If yes, atomically
  // move all child records to the real lease and update leaseIdMap.
  //
  // Why we check data.leaseAssets (incoming) rather than querying the DB for
  // a real-code LeaseAsset: Step 15 hasn't run yet, so the real-code lease
  // exists in the DB but has no LeaseAsset rows yet. We know the intended
  // mapping from the incoming spreadsheet data.
 
  // Collect the tenant IDs we're working with this import so the query is scoped.
  const tenantIdsThisImport = [...new Set(leaseOpsInput.map(o => o.tenantId))]
 
  // Load all AUTO leases for those tenants, with their current asset connections.
  const autoLeases = await prisma.lease.findMany({
    where: {
      contractCode: { startsWith: 'AUTO-' },
      tenantId:     { in: tenantIdsThisImport },
    },
    include: {
      leaseAssets: { select: { assetId: true } }
    }
  })
 const mergedAutoLeaseIds = new Set<bigint>()
 const mergedAutoToTarget = new Map<bigint, bigint>() // autoLeaseId → targetLeaseId


  for (const autoLease of autoLeases) {
    for (const { assetId } of autoLease.leaseAssets) {
 
      // Find the incoming leaseAsset row for this asset+tenant+date that has a
      // real (non-AUTO) contract code. This tells us where the asset should end up.
      const incomingLA = (data.leaseAssets ?? []).find(la => {
        // Skip rows that are still using an AUTO code — those mean the team still
        // hasn't filled in the code, so no merge should happen.
        if ((la.contractCode ?? '').startsWith('AUTO-')) return false
 
        // The tenantKey must resolve to the same DB tenantId as the AUTO lease.
        const tk  = la.tenantSapClientId || la.tenantName
        if (!tk) return false
        const tid = tenantIdMap.get(tk)
        if (tid !== autoLease.tenantId) return false
 
        // The lease start date must match.
        const ls = toUtcMidnight(la.leaseStart)
        if (ls.getTime() !== autoLease.leaseStart.getTime()) return false
 
        // The asset must match.
        const aid = assetIdMap.get(la.assetMoaiCode)
        return aid === assetId
      })
 
      if (!incomingLA) {
        // The team still hasn't filled in a code for this asset. Leave it alone.
        continue
      }
 
      // Resolve the target lease ID from the leaseIdMap we built in 14A.
      // The upsert in 14A guarantees the real-code lease already exists.
      const tk         = incomingLA.tenantSapClientId || incomingLA.tenantName!
      const ls         = toUtcMidnight(incomingLA.leaseStart)
      const targetKey  = `${incomingLA.contractCode ?? ''}|${tk}|${ls.toISOString()}`
      const targetLeaseId = leaseIdMap.get(targetKey)
 
      if (!targetLeaseId || targetLeaseId === autoLease.leaseId) {
        // Target not found (shouldn't happen after 14A) or it's the same lease.
        continue
      }
 
      // Atomically move all child records from the AUTO lease to the real lease.
      //
      // Why a transaction: if the process crashes between the LeaseAsset update
      // and the RentBilling update, we end up with a LeaseAsset pointing at one
      // lease and RentBillings pointing at another. The ON DELETE CASCADE on
      // LeaseAsset would then wipe the RentBillings when the AUTO lease is
      // cleaned up. Wrapping all three moves in one transaction means it either
      // fully succeeds or fully rolls back.
      await prisma.$transaction([
        prisma.leaseAsset.update({
          where: { leaseId_assetId: { leaseId: autoLease.leaseId, assetId } },
          data:  { leaseId: targetLeaseId },
        }),
        prisma.rentBilling.updateMany({
          where: { leaseId: autoLease.leaseId, assetId },
          data:  { leaseId: targetLeaseId },
        }),
        prisma.leaseAssetBaseRent.updateMany({
          where: { leaseId: autoLease.leaseId, assetId },
          data:  { leaseId: targetLeaseId },
        }),
       
      ])
     mergedAutoLeaseIds.add(autoLease.leaseId)   
     mergedAutoToTarget.set(autoLease.leaseId, targetLeaseId)


      // Update leaseIdMap so that Step 15 writes the LeaseAsset row to the
      // correct lease. Without this, the key "AUTO-EME.1|tenant|date" would
      // still resolve to the old AUTO leaseId, and Step 15 would try to upsert
      // a LeaseAsset on a lease that no longer exists (or was just cleaned up).
      for (const [k, v] of leaseIdMap.entries()) {
        if (v === autoLease.leaseId) {
          leaseIdMap.set(k, targetLeaseId)
        }
      }
    }
  }

  for (const [autoLeaseId, targetLeaseId] of mergedAutoToTarget) {
  await prisma.leaseDocument.updateMany({
    where: { leaseId: autoLeaseId },
    data:  { leaseId: targetLeaseId },
  })
}
 
  // ── 14C: ZOMBIE CLEANUP ────────────────────────────────────────────────────
  //
  // Delete AUTO-* leases that have no LeaseAsset rows left. These are the ghost
  // records left behind when every asset that was on an AUTO lease has been moved
  // to a real-code lease by the merge pass above.
  //
  // Why scoped to AUTO-% only, not all empty leases:
  //   A real-code lease can briefly have no LeaseAsset between the upsert in 14A
  //   and Step 15 writing the LeaseAsset rows. Deleting all empty leases here
  //   would wipe those. AUTO-* leases are exclusively created by our own importer
  //   as placeholders, so it is always safe to remove the ones that are now empty.
  //
  // Why this runs before Step 15 and not after:
  //   Step 15 uses leaseIdMap to write LeaseAssets. After the merge pass,
  //   leaseIdMap already points AUTO-* keys to the real lease ID. So Step 15
  //   will correctly write new LeaseAsset rows to the real lease, not the zombie.
  //   The zombie has no assets and will never get any new ones — it is safe to
  //   delete now.
  if (mergedAutoLeaseIds.size > 0) {
  await prisma.lease.deleteMany({
    where: {
      leaseId:     { in: [...mergedAutoLeaseIds] },
      leaseAssets: { none: {} },   // re-confirm it's actually empty, not just "we touched it"
      documents:   { none: {} },   // never cascade-delete a lease with a real document attached
    },
  })
}
  // ── STEP 15: LEASE ASSETS ───────────────────────────────────────────────────
  const leaseAssetSet = new Set<string>()
  const leaseAssetOps: Prisma.PrismaPromise<any>[] = []

  for (const la of data.leaseAssets ?? []) {
    const assetId   = assetIdMap.get(la.assetMoaiCode)
    const tenantKey = la.tenantKey
    if (!assetId || !tenantKey) continue
    const tenantId  = tenantIdMap.get(tenantKey)
    if (!tenantId) continue
const leaseStart = toUtcMidnight(new Date(la.leaseStart))
    const leaseKey   = `${la.contractCode ?? ''}|${tenantKey}|${leaseStart.toISOString()}`
    const leaseId    = leaseIdMap.get(leaseKey)
    if (!leaseId) continue

    const laCreate: Prisma.LeaseAssetUncheckedCreateInput = {
      leaseId,
      assetId,
      baseRent:     la.baseRent,
      rentCurrency: la.rentCurrency ?? 'EUR',
      notes:        la.notes        ?? null,
    }
    const { leaseId: _l, assetId: _a, ...laUpdate } = laCreate
    leaseAssetOps.push(
      prisma.leaseAsset.upsert({
        where:  { leaseId_assetId: { leaseId, assetId } },
        update: laUpdate,
        create: laCreate,
      })
    )
    leaseAssetSet.add(`${leaseId}|${assetId}`)
  }
  if (leaseAssetOps.length > 0) await prisma.$transaction(leaseAssetOps)

  // ── STEP 15.5: LEASE ASSET BASE RENTS ──────────────────────────────────────
  const baseRentOps: Prisma.PrismaPromise<any>[] = []
  for (const bar of data.leaseAssetBaseRents ?? []) {
    const assetId   = assetIdMap.get(bar.assetMoaiCode)
    const tenantKey = bar.tenantKey
    if (!assetId || !tenantKey) continue
    const tenantId  = tenantIdMap.get(tenantKey)
    if (!tenantId) continue
const leaseStart = toUtcMidnight(new Date(bar.leaseStart))
    const leaseKey   = `${bar.contractCode ?? ''}|${tenantKey}|${leaseStart.toISOString()}`
    const leaseId    = leaseIdMap.get(leaseKey)
    if (!leaseId) continue
    if (!leaseAssetSet.has(`${leaseId}|${assetId}`)) continue

    baseRentOps.push(
      prisma.leaseAssetBaseRent.upsert({
        where:  { leaseId_assetId_year: { leaseId, assetId, year: bar.year } },
        update: { baseRent: bar.baseRent, currency: bar.currency ?? 'EUR' },
        create: { leaseId, assetId, year: bar.year, baseRent: bar.baseRent, currency: bar.currency ?? 'EUR' },
      })
    )
  }
  if (baseRentOps.length > 0) await prisma.$transaction(baseRentOps)

  // ── STEP 16: LEASE DOCUMENTS ────────────────────────────────────────────────
  const leaseDocOps: Prisma.PrismaPromise<any>[] = []
  for (const doc of data.leaseDocuments ?? []) {
    const tenantKey = doc.tenantKey
    if (!tenantKey) continue
    const tenantId  = tenantIdMap.get(tenantKey)
    if (!tenantId) continue
const leaseStart = toUtcMidnight(new Date(doc.leaseStart))
    const leaseKey   = `${doc.contractCode ?? ''}|${tenantKey}|${leaseStart.toISOString()}`
    const leaseId    = leaseIdMap.get(leaseKey)
    if (!leaseId) continue

    const ldCreate: Prisma.LeaseDocumentUncheckedCreateInput = {
      leaseId,
      docType:     doc.docType as LeaseDocumentType,
      isAvailable: doc.isAvailable,
      fileUrl:     doc.fileUrl ?? null,
      notes:       doc.notes   ?? null,
    }
    const { leaseId: _l, docType: _d, ...ldUpdate } = ldCreate
    leaseDocOps.push(
      prisma.leaseDocument.upsert({
        where:  { leaseId_docType: { leaseId, docType: doc.docType as any } },
        update: ldUpdate,
        create: ldCreate,
      })
    )
  }
  if (leaseDocOps.length > 0) await prisma.$transaction(leaseDocOps)

  // ── STEP 17: RENT BILLINGS ──────────────────────────────────────────────────
  const billingOps: Prisma.PrismaPromise<any>[] = []
  for (const billing of data.rentBillings ?? []) {
    const assetId   = assetIdMap.get(billing.assetMoaiCode)
    const tenantKey = billing.tenantKey
    if (!assetId || !tenantKey) continue
    const tenantId  = tenantIdMap.get(tenantKey)
    if (!tenantId) continue
const leaseStart = toUtcMidnight(new Date(billing.leaseStart))
    const leaseKey   = `${billing.contractCode ?? ''}|${tenantKey}|${leaseStart.toISOString()}`
    const leaseId    = leaseIdMap.get(leaseKey)
    if (!leaseId) continue
    if (!leaseAssetSet.has(`${leaseId}|${assetId}`)) continue

    const billingCreate: Prisma.RentBillingUncheckedCreateInput = {
      leaseId,
      assetId,
      billingMonth: toUtcMidnight(new Date(billing.billingMonth)),
      amountDue:    billing.amountDue,
      amountPaid: billing.amountPaid ?? 0,
      currency:     billing.currency   ?? 'EUR',
      status:       normaliseBillingStatus(billing.status),
      paidOn:       billing.paidOn ? toUtcMidnight(new Date(billing.paidOn)) : null,
      notes:        billing.notes  ?? null,
    }
    
    const { leaseId: _l, assetId: _a, billingMonth: _bm, ...billingUpdate } = billingCreate
    billingOps.push(
      prisma.rentBilling.upsert({
        where: {
          leaseId_assetId_billingMonth: { leaseId, assetId, billingMonth: toUtcMidnight(new Date(billing.billingMonth)) },
        },
        update: billingUpdate,
        create: billingCreate,
      })
    )
  }
  if (billingOps.length > 0) await prisma.$transaction(billingOps)

  return {
    ownersProcessed:              data.owners.length,
    costCentersProcessed:         data.costCenters.length,
    developmentsProcessed:        data.developments.length,
    condominiumsProcessed:        (data.condominiums ?? []).length,
    assetsProcessed:              data.assets.length,
    assetOwnersProcessed:         data.assetOwners.length,
    appraisalsProcessed:          (data.appraisals ?? []).length,
    energyCertificatesProcessed:  (data.energyCertificates ?? []).length,
    assetDocumentsProcessed:      (data.assetDocuments ?? []).length,
    assetAmenitiesProcessed:      (data.assetAmenities ?? []).length,
    tenantsProcessed:             (data.tenants ?? []).length,
    leasesProcessed:              (data.leases ?? []).length,
    leaseAssetsProcessed:         (data.leaseAssets ?? []).length,
    leaseAssetBaseRentsProcessed: (data.leaseAssetBaseRents ?? []).length,
    leaseDocumentsProcessed:      (data.leaseDocuments ?? []).length,
    rentBillingsProcessed:        (data.rentBillings ?? []).length,
  }
}

// ─── NORMALISERS ──────────────────────────────────────────────────────────────

function normaliseEnergyClass(
  raw: string,
): 'A_PLUS' | 'A' | 'B' | 'B_MINUS' | 'C' | 'D' | 'E' | 'F' | 'G' | undefined {
  const map: Record<string, 'A_PLUS' | 'A' | 'B' | 'B_MINUS' | 'C' | 'D' | 'E' | 'F' | 'G'> = {
    'A+': 'A_PLUS', 'A_PLUS': 'A_PLUS', 'A': 'A', 'B': 'B',
    'B-': 'B_MINUS', 'B_MINUS': 'B_MINUS', 'C': 'C', 'D': 'D',
    'E': 'E', 'F': 'F', 'G': 'G',
  }
  return map[raw.trim().toUpperCase()]
}

function normaliseLeaseTermType(
  raw: string,
): 'RENEWABLE' | 'NON_RENEWABLE' | 'FIXED_TERM' | undefined {
  const map: Record<string, 'RENEWABLE' | 'NON_RENEWABLE' | 'FIXED_TERM'> = {
    'RENEWABLE': 'RENEWABLE', 'RENOVÁVEL': 'RENEWABLE', 'RENOVAVEL': 'RENEWABLE',
    'NON_RENEWABLE': 'NON_RENEWABLE', 'NÃO RENOVÁVEL': 'NON_RENEWABLE', 'NAO RENOVAVEL': 'NON_RENEWABLE',
    'FIXED_TERM': 'FIXED_TERM', 'PRAZO FIXO': 'FIXED_TERM', 'FIXED': 'FIXED_TERM',
  }
  return map[raw.trim().toUpperCase()]
}

function normaliseBillingStatus(
  raw: string | undefined,
): 'SCHEDULED' | 'INVOICED' | 'PAID' | 'OVERDUE' | 'WAIVED' {
  if (!raw) return 'SCHEDULED'
  const map: Record<string, 'SCHEDULED' | 'INVOICED' | 'PAID' | 'OVERDUE' | 'WAIVED'> = {
    'SCHEDULED': 'SCHEDULED', 'AGENDADO': 'SCHEDULED',
    'INVOICED': 'INVOICED', 'FATURADO': 'INVOICED',
    'PAID': 'PAID', 'PAGO': 'PAID',
    'OVERDUE': 'OVERDUE', 'EM ATRASO': 'OVERDUE',
    'WAIVED': 'WAIVED', 'ISENTO': 'WAIVED',
  }
  return map[raw.trim().toUpperCase()] ?? 'SCHEDULED'
}