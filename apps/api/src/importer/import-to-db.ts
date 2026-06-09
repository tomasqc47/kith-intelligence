import { prisma } from '@kith/db'
import { Prisma, type PropertyType, type AssetState, type AssetDocumentType, type LeaseDocumentType } from '@kith/db'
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
  const allCondos   = await prisma.condominium.findMany({ select: { nif: true, condoId: true } })
  const condoIdMap  = new Map(allCondos.filter(c => c.nif).map(c => [c.nif!, c.condoId]))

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

  // ── STEP 13: TENANTS ────────────────────────────────────────────────────────
  // Upsert all tenants with sapClientId in one transaction
  const tenantIdMap = new Map<string, bigint>()

  const tenantsWithSap    = (data.tenants ?? []).filter(t =>  t.sapClientId)
  const tenantsWithoutSap = (data.tenants ?? []).filter(t => !t.sapClientId)

  const upsertedTenants = await prisma.$transaction(
    tenantsWithSap.map(tenant =>
      prisma.tenant.upsert({
        where:  { sapClientId: tenant.sapClientId! },
        update: { name: tenant.name, email: tenant.email ?? null, phone: tenant.phone ?? null },
        create: { name: tenant.name, sapClientId: tenant.sapClientId, email: tenant.email ?? null, phone: tenant.phone ?? null },
      })
    )
  )
  for (const record of upsertedTenants) {
    const key = record.sapClientId ?? record.name
    tenantIdMap.set(key, record.tenantId)
  }

  // Tenants without SAP ID — sequential since they need findFirst
  for (const tenant of tenantsWithoutSap) {
    const existing = await prisma.tenant.findFirst({ where: { name: tenant.name }, select: { tenantId: true } })
    let tenantId: bigint
    if (existing) {
      await prisma.tenant.update({ where: { tenantId: existing.tenantId }, data: { email: tenant.email ?? null, phone: tenant.phone ?? null } })
      tenantId = existing.tenantId
    } else {
      const created = await prisma.tenant.create({ data: { name: tenant.name, email: tenant.email ?? null, phone: tenant.phone ?? null } })
      tenantId = created.tenantId
    }
    tenantIdMap.set(tenant.name, tenantId)
  }

  // ── STEP 14: LEASES ─────────────────────────────────────────────────────────
  const leaseIdMap = new Map<string, bigint>()

  const leaseOpsInput = (data.leases ?? []).map(lease => {
    const tenantKey = lease.tenantSapClientId || lease.tenantName
    if (!tenantKey) return null
    const tenantId = tenantIdMap.get(tenantKey)
    if (!tenantId) return null
    const normalisedTermType = normaliseLeaseTermType(lease.termType)
    if (!normalisedTermType) return null
    const leaseStart = new Date(lease.leaseStart)
    return { lease, tenantId, normalisedTermType, leaseStart, tenantKey }
  }).filter(Boolean) as NonNullable<{ lease: MappedLease; tenantId: bigint; normalisedTermType: string; leaseStart: Date; tenantKey: string }[]>

  const upsertedLeases = await prisma.$transaction(
    leaseOpsInput.map(({ lease, tenantId, normalisedTermType, leaseStart }) => {
      const leaseCreate: Prisma.LeaseUncheckedCreateInput = {
        tenantId,
        contractCode:      lease.contractCode      ?? null,
        leaseStart,
        leaseEnd:          lease.leaseEnd          ? new Date(lease.leaseEnd) : null,
        termType:          normalisedTermType as any,
        initialTermMonths: lease.initialTermMonths ?? null,
        renewalTermMonths: lease.renewalTermMonths ?? null,
        breakTermMonths:   lease.breakTermMonths   ?? null,
        termsDescription:  lease.termsDescription  ?? null,
        depositAmount:     lease.depositAmount     ?? null,
        notes:             lease.notes             ?? null,
      }
      const { tenantId: _t, contractCode: _c, leaseStart: _ls, ...leaseUpdate } = leaseCreate
      return prisma.lease.upsert({
        where: {
          tenantId_contractCode_leaseStart: { tenantId, contractCode: lease.contractCode ?? '', leaseStart },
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

  // ── STEP 15: LEASE ASSETS ───────────────────────────────────────────────────
  const leaseAssetSet = new Set<string>()
  const leaseAssetOps: Prisma.PrismaPromise<any>[] = []

  for (const la of data.leaseAssets ?? []) {
    const assetId   = assetIdMap.get(la.assetMoaiCode)
    const tenantKey = la.tenantSapClientId || la.tenantName
    if (!assetId || !tenantKey) continue
    const tenantId  = tenantIdMap.get(tenantKey)
    if (!tenantId) continue
    const leaseStart = new Date(la.leaseStart)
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
    const tenantKey = bar.tenantSapClientId || bar.tenantName
    if (!assetId || !tenantKey) continue
    const tenantId  = tenantIdMap.get(tenantKey)
    if (!tenantId) continue
    const leaseStart = new Date(bar.leaseStart)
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
    const tenantKey = doc.tenantSapClientId || doc.tenantName
    if (!tenantKey) continue
    const tenantId  = tenantIdMap.get(tenantKey)
    if (!tenantId) continue
    const leaseStart = new Date(doc.leaseStart)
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
    const tenantKey = billing.tenantSapClientId || billing.tenantName
    if (!assetId || !tenantKey) continue
    const tenantId  = tenantIdMap.get(tenantKey)
    if (!tenantId) continue
    const leaseStart = new Date(billing.leaseStart)
    const leaseKey   = `${billing.contractCode ?? ''}|${tenantKey}|${leaseStart.toISOString()}`
    const leaseId    = leaseIdMap.get(leaseKey)
    if (!leaseId) continue
    if (!leaseAssetSet.has(`${leaseId}|${assetId}`)) continue

    const billingCreate: Prisma.RentBillingUncheckedCreateInput = {
      leaseId,
      assetId,
      billingMonth: new Date(billing.billingMonth),
      amountDue:    billing.amountDue,
amountPaid: normaliseBillingStatus(billing.status) === 'PAID' ? billing.amountDue : (billing.amountPaid ?? 0),
      currency:     billing.currency   ?? 'EUR',
      status:       normaliseBillingStatus(billing.status),
      paidOn:       billing.paidOn ? new Date(billing.paidOn) : null,
      notes:        billing.notes  ?? null,
    }
    
    const { leaseId: _l, assetId: _a, billingMonth: _bm, ...billingUpdate } = billingCreate
    billingOps.push(
      prisma.rentBilling.upsert({
        where: {
          leaseId_assetId_billingMonth: { leaseId, assetId, billingMonth: new Date(billing.billingMonth) },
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