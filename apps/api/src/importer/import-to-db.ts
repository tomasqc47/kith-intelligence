import { prisma } from '@kith/db'
import { Prisma } from '@kith/db'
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
  MappedRentBilling,
} from './types.js'

// ─── RESULT SHAPE ─────────────────────────────────────────────────────────────

export interface ImportToDbResult {
  ownersProcessed:             number
  costCentersProcessed:        number
  developmentsProcessed:       number
  condominiumsProcessed:       number
  assetsProcessed:             number
  assetOwnersProcessed:        number
  appraisalsProcessed:         number
  energyCertificatesProcessed: number
  assetDocumentsProcessed:     number
  assetAmenitiesProcessed:     number
  tenantsProcessed:            number
  leasesProcessed:             number
  leaseAssetsProcessed:        number
  leaseDocumentsProcessed:     number
  rentBillingsProcessed:       number
}

// ─── MAIN IMPORT FUNCTION ─────────────────────────────────────────────────────
// Receives clean arrays from map-rows.ts and writes them to the database
// in dependency order so foreign keys are always satisfied:
//
//   1. owners              (no deps)
//   2. cost centers        (no deps)
//   3. developments        (no deps)
//   4. condominiums        (no deps)
//   5. asset classes       (upserted inline per asset)
//   6. assets              (→ cost centers, developments, asset classes)
//   7. asset owners        (→ assets, owners)
//   8. appraisals          (→ assets)
//   9. energy certs        (→ assets)
//  10. asset documents     (→ assets)
//  11. asset amenities     (→ assets)
//  12. condo assets        (→ condominiums, assets)
//  13. tenants             (no deps)
//  14. leases              (→ tenants)
//  15. lease assets        (→ leases, assets)
//  16. lease documents     (→ leases)
//  17. rent billings       (→ lease assets)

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
  leaseDocuments?:      MappedLeaseDocument[]
  rentBillings?:        MappedRentBilling[]
}): Promise<ImportToDbResult> {

  // ── STEP 1: OWNERS ──────────────────────────────────────────────────────────
  for (const owner of data.owners) {
    await prisma.owner.upsert({
      where:  { code: owner.code },
      update: { name: owner.name },
      create: { code: owner.code, name: owner.name },
    })
  }

  // ── STEP 2: COST CENTERS ────────────────────────────────────────────────────
  for (const cc of data.costCenters) {
    await prisma.costCenter.upsert({
      where:  { code: cc.code },
      update: { name: cc.name },
      create: { code: cc.code, name: cc.name },
    })
  }

  // ── STEP 3: DEVELOPMENTS ────────────────────────────────────────────────────
  // Typed explicitly to avoid Prisma's update/create union ambiguity.
  for (const dev of data.developments) {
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
    await prisma.development.upsert({
      where:  { name: dev.name },
      update: devUpdate,
      create: devCreate,
    })
  }

  // ── STEP 4: CONDOMINIUMS ────────────────────────────────────────────────────
  let condominiumsProcessed = 0
  for (const condo of data.condominiums ?? []) {
    const condoUpdate: Prisma.CondominiumUpdateInput = {
      name:  condo.name,
      email: condo.email ?? null,
      phone: condo.phone ?? null,
    }
    if (condo.nif) {
      const condoCreate: Prisma.CondominiumCreateInput = {
        name:  condo.name,
        nif:   condo.nif,
        email: condo.email ?? null,
        phone: condo.phone ?? null,
      }
      await prisma.condominium.upsert({
        where:  { nif: condo.nif },
        update: condoUpdate,
        create: condoCreate,
      })
    } else {
      const existing = await prisma.condominium.findFirst({ where: { name: condo.name } })
      if (!existing) {
        await prisma.condominium.create({
          data: { name: condo.name, email: condo.email ?? null, phone: condo.phone ?? null },
        })
      } else {
        await prisma.condominium.update({
          where: { condoId: existing.condoId },
          data:  condoUpdate,
        })
      }
    }
    condominiumsProcessed++
  }

  // ── STEP 5 + 6: ASSET CLASSES (inline) + ASSETS ─────────────────────────────
  for (const asset of data.assets) {

    // Resolve optional cost center ID
    let costCenterId: bigint | null = null
    if (asset.costCenterCode) {
      const cc = await prisma.costCenter.findUnique({
        where:  { code: asset.costCenterCode },
        select: { costCenterId: true },
      })
      costCenterId = cc?.costCenterId ?? null
    }

    // Resolve optional development ID
    let developmentId: bigint | null = null
    if (asset.developmentName) {
      const dev = await prisma.development.findUnique({
        where:  { name: asset.developmentName },
        select: { developmentId: true },
      })
      developmentId = dev?.developmentId ?? null
    }

    // Upsert asset class — create with code as placeholder name if unknown
    await prisma.assetClass.upsert({
      where:  { code: asset.assetClassCode },
      update: {},
      create: { code: asset.assetClassCode, namePt: asset.assetClassCode, nameEn: asset.assetClassCode },
    })

    // Typed explicitly so Prisma doesn't have to resolve the union itself.
    const assetCreate: Prisma.AssetUncheckedCreateInput = {
      moaiCode:              asset.moaiCode,
      assetClassCode:        asset.assetClassCode,
      propertyType:          asset.propertyType          as Prisma.EnumPropertyTypeFilter<'Asset'>['equals'],
      propertyUse:           asset.propertyUse           ?? null,
      state:                 asset.state                 as Prisma.EnumAssetStateFilter<'Asset'>['equals'],
      strategy:              asset.strategy              ?? null,
      costCenterId:          costCenterId,
      developmentId:         developmentId,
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

    // Update shape omits moaiCode (it's the where key, not a mutable field).
    const { moaiCode: _omit, ...assetUpdate } = assetCreate

    await prisma.asset.upsert({
      where:  { moaiCode: asset.moaiCode },
      update: assetUpdate,
      create: assetCreate,
    })
  }

  // ── STEP 7: ASSET OWNERS ────────────────────────────────────────────────────
  let assetOwnersProcessed = 0
  for (const ao of data.assetOwners) {
    const assetRecord = await prisma.asset.findUnique({
      where:  { moaiCode: ao.assetMoaiCode },
      select: { assetId: true },
    })
    const ownerRecord = await prisma.owner.findUnique({
      where:  { code: ao.ownerCode },
      select: { ownerId: true },
    })
    if (!assetRecord || !ownerRecord) continue

    const pct = ao.ownershipPercentage ?? null
    await prisma.assetOwner.upsert({
      where: {
        assetId_ownerId: { assetId: assetRecord.assetId, ownerId: ownerRecord.ownerId },
      },
      update: { ownershipPercentage: pct },
      create: { assetId: assetRecord.assetId, ownerId: ownerRecord.ownerId, ownershipPercentage: pct },
    })
    assetOwnersProcessed++
  }

  // ── STEP 8: APPRAISALS ──────────────────────────────────────────────────────
  let appraisalsProcessed = 0
  for (const appraisal of data.appraisals ?? []) {
    const assetRecord = await prisma.asset.findUnique({
      where:  { moaiCode: appraisal.assetMoaiCode },
      select: { assetId: true },
    })
    if (!assetRecord) continue

    const appraisalCreate: Prisma.AssetAppraisalUncheckedCreateInput = {
      assetId:        assetRecord.assetId,
      appraisedValue: appraisal.appraisedValue,
      appraisalYear:  appraisal.appraisalYear,
      appraisalDate:  appraisal.appraisalDate ? new Date(appraisal.appraisalDate) : null,
      appraiser:      appraisal.appraiser     ?? null,
    }
    const { assetId: _a, appraisalYear: _y, ...appraisalUpdate } = appraisalCreate

    await prisma.assetAppraisal.upsert({
      where: {
        assetId_appraisalYear: { assetId: assetRecord.assetId, appraisalYear: appraisal.appraisalYear },
      },
      update: appraisalUpdate,
      create: appraisalCreate,
    })
    appraisalsProcessed++
  }

  // ── STEP 9: ENERGY CERTIFICATES ─────────────────────────────────────────────
  let energyCertificatesProcessed = 0
  for (const cert of data.energyCertificates ?? []) {
    const assetRecord = await prisma.asset.findUnique({
      where:  { moaiCode: cert.assetMoaiCode },
      select: { assetId: true },
    })
    if (!assetRecord) continue

    const normalisedClass = normaliseEnergyClass(cert.class)
    if (!normalisedClass) continue

    const certCreate: Prisma.EnergyCertificateUncheckedCreateInput = {
      assetId:    assetRecord.assetId,
      reference:  cert.reference,
      class:      normalisedClass,
      validUntil: new Date(cert.validUntil),
      issuedOn:   cert.issuedOn ? new Date(cert.issuedOn) : null,
    }
    const { assetId: _a, ...certUpdate } = certCreate

    await prisma.energyCertificate.upsert({
      where:  { assetId: assetRecord.assetId },
      update: certUpdate,
      create: certCreate,
    })
    energyCertificatesProcessed++
  }

  // ── STEP 10: ASSET DOCUMENTS ────────────────────────────────────────────────
  let assetDocumentsProcessed = 0
  for (const doc of data.assetDocuments ?? []) {
    const assetRecord = await prisma.asset.findUnique({
      where:  { moaiCode: doc.assetMoaiCode },
      select: { assetId: true },
    })
    if (!assetRecord) continue

    const docCreate: Prisma.AssetDocumentUncheckedCreateInput = {
      assetId:     assetRecord.assetId,
      docType:     doc.docType as Prisma.EnumAssetDocumentTypeFilter<'AssetDocument'>['equals'],
      isAvailable: doc.isAvailable,
      fileUrl:     doc.fileUrl ?? null,
      notes:       doc.notes   ?? null,
    }
    const { assetId: _a, docType: _d, ...docUpdate } = docCreate

    await prisma.assetDocument.upsert({
      where: {
        assetId_docType: { assetId: assetRecord.assetId, docType: doc.docType as any },
      },
      update: docUpdate,
      create: docCreate,
    })
    assetDocumentsProcessed++
  }

  // ── STEP 11: ASSET AMENITIES ────────────────────────────────────────────────
  let assetAmenitiesProcessed = 0
  for (const amenity of data.assetAmenities ?? []) {
    const assetRecord = await prisma.asset.findUnique({
      where:  { moaiCode: amenity.assetMoaiCode },
      select: { assetId: true },
    })
    if (!assetRecord) continue

    const amenityCreate: Prisma.AssetAmenityUncheckedCreateInput = {
      assetId:         assetRecord.assetId,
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

    await prisma.assetAmenity.upsert({
      where:  { assetId: assetRecord.assetId },
      update: amenityUpdate,
      create: amenityCreate,
    })
    assetAmenitiesProcessed++
  }

  // ── STEP 12: CONDO ASSETS ───────────────────────────────────────────────────
  for (const ca of data.condoAssets ?? []) {
    const assetRecord = await prisma.asset.findUnique({
      where:  { moaiCode: ca.assetMoaiCode },
      select: { assetId: true },
    })
    // condoNif is the natural key — look up by nif
    const condoRecord = ca.condoNif
      ? await prisma.condominium.findUnique({
          where:  { nif: ca.condoNif },
          select: { condoId: true },
        })
      : null
    if (!assetRecord || !condoRecord) continue

    const caCreate: Prisma.CondoAssetUncheckedCreateInput = {
      condoId:            condoRecord.condoId,
      assetId:            assetRecord.assetId,
      quota:              ca.quota              ?? null,
      reserveFundMonthly: ca.reserveFundMonthly ?? null,
      totalMonthlyFee:    ca.totalMonthlyFee    ?? null,
      currency:           ca.currency           ?? 'EUR',
    }
    const { condoId: _c, assetId: _a, ...caUpdate } = caCreate

    await prisma.condoAsset.upsert({
      where: {
        condoId_assetId: { condoId: condoRecord.condoId, assetId: assetRecord.assetId },
      },
      update: caUpdate,
      create: caCreate,
    })
  }

  // ── STEP 13: TENANTS ────────────────────────────────────────────────────────
  // Build a lookup map: tenantKey → DB tenantId
  // tenantKey = sapClientId if present, otherwise tenant name.
  // This map is reused in all downstream steps so we never re-query by sapClientId
  // (which fails when the field is absent).
  let tenantsProcessed = 0
  const tenantIdMap = new Map<string, bigint>()  // tenantKey → tenantId

  for (const tenant of data.tenants ?? []) {
    const tenantKey = tenant.sapClientId ?? tenant.name

    let tenantId: bigint

    if (tenant.sapClientId) {
      const record = await prisma.tenant.upsert({
        where:  { sapClientId: tenant.sapClientId },
        update: { name: tenant.name, email: tenant.email ?? null, phone: tenant.phone ?? null },
        create: { name: tenant.name, sapClientId: tenant.sapClientId, email: tenant.email ?? null, phone: tenant.phone ?? null },
      })
      tenantId = record.tenantId
    } else {
      // No SAP ID — find or create by name
      const existing = await prisma.tenant.findFirst({
        where:  { name: tenant.name },
        select: { tenantId: true },
      })
      if (existing) {
        await prisma.tenant.update({
          where: { tenantId: existing.tenantId },
          data:  { email: tenant.email ?? null, phone: tenant.phone ?? null },
        })
        tenantId = existing.tenantId
      } else {
        const created = await prisma.tenant.create({
          data: { name: tenant.name, email: tenant.email ?? null, phone: tenant.phone ?? null },
        })
        tenantId = created.tenantId
      }
    }

    tenantIdMap.set(tenantKey, tenantId)
    tenantsProcessed++
  }

  // ── STEP 14: LEASES ─────────────────────────────────────────────────────────
  // Also build a lease lookup map: leaseKey → DB leaseId
  // leaseKey = contractCode|tenantKey|leaseStart.toISOString()
  let leasesProcessed = 0
  const leaseIdMap = new Map<string, bigint>()  // leaseKey → leaseId

  for (const lease of data.leases ?? []) {
    const tenantKey = lease.tenantSapClientId || lease.tenantName
    if (!tenantKey) continue

    const tenantId = tenantIdMap.get(tenantKey)
    if (!tenantId) continue

    const normalisedTermType = normaliseLeaseTermType(lease.termType)
    if (!normalisedTermType) continue

    const leaseStart = new Date(lease.leaseStart)
    const leaseKey   = `${lease.contractCode ?? ''}|${tenantKey}|${leaseStart.toISOString()}`

    const leaseCreate: Prisma.LeaseUncheckedCreateInput = {
      tenantId,
      contractCode:      lease.contractCode      ?? null,
      leaseStart,
      leaseEnd:          lease.leaseEnd          ? new Date(lease.leaseEnd) : null,
      termType:          normalisedTermType,
      initialTermMonths: lease.initialTermMonths ?? null,
      renewalTermMonths: lease.renewalTermMonths ?? null,
      breakTermMonths:   lease.breakTermMonths   ?? null,
      termsDescription:  lease.termsDescription  ?? null,
      depositAmount:     lease.depositAmount     ?? null,
      notes:             lease.notes             ?? null,
    }
    const { tenantId: _t, contractCode: _c, leaseStart: _ls, ...leaseUpdate } = leaseCreate

    const leaseRecord = await prisma.lease.upsert({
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

    leaseIdMap.set(leaseKey, leaseRecord.leaseId)
    leasesProcessed++
  }

  // ── STEP 15: LEASE ASSETS ───────────────────────────────────────────────────
  let leaseAssetsProcessed = 0
  const leaseAssetSet = new Set<string>()  // tracks successfully created lease assets

  for (const la of data.leaseAssets ?? []) {
    const assetRecord = await prisma.asset.findUnique({
      where:  { moaiCode: la.assetMoaiCode },
      select: { assetId: true },
    })
    if (!assetRecord) continue

    const tenantKey  = la.tenantSapClientId || la.tenantName
    if (!tenantKey) continue
    const tenantId   = tenantIdMap.get(tenantKey)
    if (!tenantId) continue

    const leaseStart = new Date(la.leaseStart)
    const leaseKey   = `${la.contractCode ?? ''}|${tenantKey}|${leaseStart.toISOString()}`
    const leaseId    = leaseIdMap.get(leaseKey)
    if (!leaseId) continue

    const laCreate: Prisma.LeaseAssetUncheckedCreateInput = {
      leaseId,
      assetId:      assetRecord.assetId,
      baseRent:     la.baseRent,
      rentCurrency: la.rentCurrency ?? 'EUR',
      notes:        la.notes        ?? null,
    }
    const { leaseId: _l, assetId: _a, ...laUpdate } = laCreate

    await prisma.leaseAsset.upsert({
      where: {
        leaseId_assetId: { leaseId, assetId: assetRecord.assetId },
      },
      update: laUpdate,
      create: laCreate,
    })

    // Track for billing step — key = leaseId|assetId
    leaseAssetSet.add(`${leaseId}|${assetRecord.assetId}`)
    leaseAssetsProcessed++
  }

  // ── STEP 16: LEASE DOCUMENTS ────────────────────────────────────────────────
  let leaseDocumentsProcessed = 0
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
      docType:     doc.docType as Prisma.EnumLeaseDocumentTypeFilter<'LeaseDocument'>['equals'],
      isAvailable: doc.isAvailable,
      fileUrl:     doc.fileUrl ?? null,
      notes:       doc.notes   ?? null,
    }
    const { leaseId: _l, docType: _d, ...ldUpdate } = ldCreate

    await prisma.leaseDocument.upsert({
      where: {
        leaseId_docType: { leaseId, docType: doc.docType as any },
      },
      update: ldUpdate,
      create: ldCreate,
    })
    leaseDocumentsProcessed++
  }

  // ── STEP 17: RENT BILLINGS ──────────────────────────────────────────────────
  let rentBillingsProcessed = 0
  for (const billing of data.rentBillings ?? []) {
    const assetRecord = await prisma.asset.findUnique({
      where:  { moaiCode: billing.assetMoaiCode },
      select: { assetId: true },
    })
    if (!assetRecord) continue

    const tenantKey = billing.tenantSapClientId || billing.tenantName
    if (!tenantKey) continue
    const tenantId  = tenantIdMap.get(tenantKey)
    if (!tenantId) continue

    const leaseStart = new Date(billing.leaseStart)
    const leaseKey   = `${billing.contractCode ?? ''}|${tenantKey}|${leaseStart.toISOString()}`
    const leaseId    = leaseIdMap.get(leaseKey)
    if (!leaseId) continue

    // Guard: leaseAsset junction must exist before we insert a billing
    const laKey = `${leaseId}|${assetRecord.assetId}`
    if (!leaseAssetSet.has(laKey)) continue

    const billingCreate: Prisma.RentBillingUncheckedCreateInput = {
      leaseId,
      assetId:      assetRecord.assetId,
      billingMonth: new Date(billing.billingMonth),
      amountDue:    billing.amountDue,
      amountPaid:   billing.amountPaid ?? 0,
      currency:     billing.currency   ?? 'EUR',
      status:       normaliseBillingStatus(billing.status),
      paidOn:       billing.paidOn ? new Date(billing.paidOn) : null,
      notes:        billing.notes  ?? null,
    }
    const { leaseId: _l, assetId: _a, billingMonth: _bm, ...billingUpdate } = billingCreate

    await prisma.rentBilling.upsert({
      where: {
        leaseId_assetId_billingMonth: {
          leaseId,
          assetId:      assetRecord.assetId,
          billingMonth: new Date(billing.billingMonth),
        },
      },
      update: billingUpdate,
      create: billingCreate,
    })
    rentBillingsProcessed++
  }

  return {
    ownersProcessed:             data.owners.length,
    costCentersProcessed:        data.costCenters.length,
    developmentsProcessed:       data.developments.length,
    condominiumsProcessed,
    assetsProcessed:             data.assets.length,
    assetOwnersProcessed,
    appraisalsProcessed,
    energyCertificatesProcessed,
    assetDocumentsProcessed,
    assetAmenitiesProcessed,
    tenantsProcessed,
    leasesProcessed,
    leaseAssetsProcessed,
    leaseDocumentsProcessed,
    rentBillingsProcessed,
  }
}

// ─── NORMALISERS ──────────────────────────────────────────────────────────────

function normaliseEnergyClass(
  raw: string,
): 'A_PLUS' | 'A' | 'B' | 'B_MINUS' | 'C' | 'D' | 'E' | 'F' | 'G' | undefined {
  const map: Record<string, 'A_PLUS' | 'A' | 'B' | 'B_MINUS' | 'C' | 'D' | 'E' | 'F' | 'G'> = {
    'A+':      'A_PLUS',
    'A_PLUS':  'A_PLUS',
    'A':       'A',
    'B':       'B',
    'B-':      'B_MINUS',
    'B_MINUS': 'B_MINUS',
    'C':       'C',
    'D':       'D',
    'E':       'E',
    'F':       'F',
    'G':       'G',
  }
  return map[raw.trim().toUpperCase()]
}

function normaliseLeaseTermType(
  raw: string,
): 'RENEWABLE' | 'NON_RENEWABLE' | 'FIXED_TERM' | undefined {
  const map: Record<string, 'RENEWABLE' | 'NON_RENEWABLE' | 'FIXED_TERM'> = {
    'RENEWABLE':     'RENEWABLE',
    'RENOVÁVEL':     'RENEWABLE',
    'RENOVAVEL':     'RENEWABLE',
    'NON_RENEWABLE': 'NON_RENEWABLE',
    'NÃO RENOVÁVEL': 'NON_RENEWABLE',
    'NAO RENOVAVEL': 'NON_RENEWABLE',
    'FIXED_TERM':    'FIXED_TERM',
    'PRAZO FIXO':    'FIXED_TERM',
    'FIXED':         'FIXED_TERM',
  }
  return map[raw.trim().toUpperCase()]
}

function normaliseBillingStatus(
  raw: string | undefined,
): 'SCHEDULED' | 'INVOICED' | 'PAID' | 'OVERDUE' | 'WAIVED' {
  if (!raw) return 'SCHEDULED'
  const map: Record<string, 'SCHEDULED' | 'INVOICED' | 'PAID' | 'OVERDUE' | 'WAIVED'> = {
    'SCHEDULED': 'SCHEDULED',
    'AGENDADO':  'SCHEDULED',
    'INVOICED':  'INVOICED',
    'FATURADO':  'INVOICED',
    'PAID':      'PAID',
    'PAGO':      'PAID',
    'OVERDUE':   'OVERDUE',
    'EM ATRASO': 'OVERDUE',
    'WAIVED':    'WAIVED',
    'ISENTO':    'WAIVED',
  }
  return map[raw.trim().toUpperCase()] ?? 'SCHEDULED'
}