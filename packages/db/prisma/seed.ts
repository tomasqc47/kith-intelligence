/**
 * Seed script for Meridian Intelligence — OLTP schema (packages/db)
 *
 * Populates: asset_classes, owners, cost_centers, developments, condominiums,
 * tenants, assets (+ owners, appraisals, energy certs, documents, amenities),
 * condo_assets, condo_payments, leases, lease_assets, lease_asset_base_rents,
 * lease_documents, rent_billings.
 *
 * All data is FICTIONAL — generated for portfolio/demo purposes only.
 *
 * Usage:
 *   1. cd packages/db
 *   2. npm install -D @faker-js/faker
 *   3. Add to package.json:  "prisma": { "seed": "tsx prisma/seed.ts" }
 *      (install tsx if needed: npm install -D tsx)
 *   4. npx prisma db seed
 */

import { PrismaClient, AssetState, LeaseTermType, PropertyType, EnergyClass, BillingStatus, CondoPaymentStatus, AssetDocumentType, LeaseDocumentType } from '@prisma/client';
import { faker } from '@faker-js/faker';

faker.seed(42); // reproducible dataset
const prisma = new PrismaClient();

// ─── CONFIG ─────────────────────────────────────────────────────────────────
const NUM_DEVELOPMENTS = 6;
const NUM_ASSETS = 30;
const NUM_TENANTS = 15;
const BILLING_MONTHS_BACK = 24;

const PT_CITIES = [
  { city: 'Porto', region: 'Norte', sub1: 'Porto', sub2: 'Cedofeita' },
  { city: 'Lisboa', region: 'Área Metropolitana de Lisboa', sub1: 'Lisboa', sub2: 'Avenidas Novas' },
  { city: 'Braga', region: 'Norte', sub1: 'Braga', sub2: 'São Victor' },
  { city: 'Coimbra', region: 'Centro', sub1: 'Coimbra', sub2: 'Santa Clara' },
  { city: 'Faro', region: 'Algarve', sub1: 'Faro', sub2: 'Sé' },
  { city: 'Aveiro', region: 'Centro', sub1: 'Aveiro', sub2: 'Glória' },
];

const ASSET_CLASSES = [
  { code: 'OFF', namePt: 'Escritórios', nameEn: 'Offices' },
  { code: 'RET', namePt: 'Comércio', nameEn: 'Retail' },
  { code: 'WHS', namePt: 'Armazém', nameEn: 'Warehouse' },
  { code: 'RES', namePt: 'Residencial', nameEn: 'Residential' },
  { code: 'LND', namePt: 'Terreno', nameEn: 'Land' },
  { code: 'HTL', namePt: 'Hotelaria', nameEn: 'Hospitality' },
  { code: 'IND', namePt: 'Industrial', nameEn: 'Industrial' },
];

const PROPERTY_TYPE_BY_CLASS: Record<string, PropertyType> = {
  OFF: 'SERVICES',
  RET: 'COMMERCIAL',
  WHS: 'INDUSTRIAL_LOGISTICS',
  RES: 'RESIDENTIAL',
  LND: 'LAND',
  HTL: 'HOSPITALITY',
  IND: 'INDUSTRIAL_LOGISTICS',
};

const ENERGY_CLASSES: EnergyClass[] = ['A_PLUS', 'A', 'B', 'B_MINUS', 'C', 'D', 'E', 'F', 'G'];

function randomDecimal(min: number, max: number, decimals = 2): string {
  return faker.number.float({ min, max, fractionDigits: decimals }).toFixed(decimals);
}

function monthStart(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d;
}

async function main() {
  console.log('Seeding Meridian Intelligence OLTP schema...');

  // ─── ASSET CLASSES ──────────────────────────────────────────────────────
  await prisma.assetClass.createMany({
    data: ASSET_CLASSES.map((c) => ({ code: c.code, namePt: c.namePt, nameEn: c.nameEn })),
    skipDuplicates: true,
  });
  console.log(`✓ ${ASSET_CLASSES.length} asset classes`);

  // ─── OWNERS ─────────────────────────────────────────────────────────────
  const ownerNames = ['Aurora Capital SGPS', 'Vetta Real Estate', 'Norteva Patrimonial'];
  const owners = [];
  for (const [i, name] of ownerNames.entries()) {
    owners.push(await prisma.owner.create({ data: { code: `OWN-${String(i + 1).padStart(3, '0')}`, name } }));
  }
  console.log(`✓ ${owners.length} owners`);

  // ─── COST CENTERS ───────────────────────────────────────────────────────
  const costCenterNames = ['Portfólio Norte', 'Portfólio Centro', 'Portfólio Sul', 'Ativos Corporativos'];
  const costCenters = [];
  for (const [i, name] of costCenterNames.entries()) {
    costCenters.push(
      await prisma.costCenter.create({
        data: { code: `CC-${String(i + 1).padStart(3, '0')}`, name, annualBudget: randomDecimal(80000, 500000) },
      }),
    );
  }
  console.log(`✓ ${costCenters.length} cost centers`);

  // ─── DEVELOPMENTS ───────────────────────────────────────────────────────
  const developments = [];
  for (let i = 0; i < NUM_DEVELOPMENTS; i++) {
    const loc = PT_CITIES[i % PT_CITIES.length];
    developments.push(
      await prisma.development.create({
        data: {
          name: `${loc.city} - ${faker.company.name().split(' ')[0]} Plaza`,
          streetAddress: faker.location.streetAddress(),
          subRegion1: loc.sub1,
          subRegion2: loc.sub2,
          region: loc.region,
          country: 'PT',
        },
      }),
    );
  }
  console.log(`✓ ${developments.length} developments`);

  // ─── CONDOMINIUMS ───────────────────────────────────────────────────────
  const condominiums = [];
  for (let i = 0; i < 4; i++) {
    condominiums.push(
      await prisma.condominium.create({
        data: {
          name: `Condomínio ${faker.location.street()}`,
          nif: faker.string.numeric(9),
          email: faker.internet.email(),
          phone: faker.phone.number(),
        },
      }),
    );
  }
  console.log(`✓ ${condominiums.length} condominiums`);

  // ─── TENANTS ────────────────────────────────────────────────────────────
  const tenants = [];
  for (let i = 0; i < NUM_TENANTS; i++) {
    tenants.push(
      await prisma.tenant.create({
        data: {
          name: faker.company.name(),
          sapClientId: `SAP-${faker.string.numeric(6)}`,
          email: faker.internet.email(),
          phone: faker.phone.number(),
        },
      }),
    );
  }
  console.log(`✓ ${tenants.length} tenants`);

  // ─── ASSETS (+ owners, appraisals, energy certs, docs, amenities) ───────
  const assets = [];
  for (let i = 0; i < NUM_ASSETS; i++) {
    const classDef = faker.helpers.arrayElement(ASSET_CLASSES);
    const development = faker.helpers.arrayElement(developments);
    const costCenter = faker.helpers.arrayElement(costCenters);
    const state = faker.helpers.weightedArrayElement([
      { value: 'LEASED', weight: 5 },
      { value: 'VACANT', weight: 2 },
      { value: 'OCCUPIED', weight: 2 },
      { value: 'NEW_PROJECT', weight: 1 },
    ]) as AssetState;

    const bookValue = Number(randomDecimal(150000, 2500000));
    const appraisalValue = bookValue * faker.number.float({ min: 1.05, max: 1.4 });

    const asset = await prisma.asset.create({
      data: {
        moaiCode: `MOAI-${String(i + 1).padStart(4, '0')}`,
        assetClassCode: classDef.code,
        propertyType: PROPERTY_TYPE_BY_CLASS[classDef.code],
        propertyUse: faker.helpers.arrayElement(['Comercial', 'Serviços', 'Habitação', 'Logística']),
        state,
        strategy: faker.helpers.arrayElement(['HOLD', 'CORE', 'VALUE_ADD', 'OPPORTUNISTIC']),
        costCenterId: costCenter.costCenterId,
        developmentId: development.developmentId,
        lot: faker.helpers.arrayElement(['A', 'B', 'C', null]),
        floor: faker.helpers.arrayElement(['R/C', '1', '2', '3', '-1', null]),
        streetAddress: faker.location.streetAddress(),
        postalCode: faker.location.zipCode('####-###'),
        latitude: Number(faker.location.latitude({ min: 36.9, max: 42.1 })),
        longitude: Number(faker.location.longitude({ min: -9.3, max: -6.2 })),
        grossFloorAreaSqm: randomDecimal(80, 3500),
        landAreaSqm: randomDecimal(100, 5000),
        constructionYear: faker.number.int({ min: 1975, max: 2022 }),
        okToSell: faker.datatype.boolean(),
        taxableValue: randomDecimal(100000, 2000000),
        annualImiValue: randomDecimal(500, 15000),
        imiTaxRate: randomDecimal(0.003, 0.0045, 4),
        bookValue: bookValue.toFixed(2),
        appraisalValue: appraisalValue.toFixed(2),
        appraisalDate: faker.date.past({ years: 1 }),
        currency: 'EUR',
        monthlyCondoCost: randomDecimal(50, 400),
        annualInsurance: randomDecimal(400, 3500),
        annualMaintenanceCost: randomDecimal(500, 8000),
        financingGuarantee: faker.datatype.boolean({ probability: 0.2 }),
        description: faker.lorem.sentence(),
        startOfManagement: faker.date.past({ years: 3 }),
      },
    });
    assets.push({ ...asset, classCode: classDef.code, state });

    // Owner(s) — 1 or 2 owners split
    const numOwners = faker.datatype.boolean({ probability: 0.3 }) ? 2 : 1;
    const selectedOwners = faker.helpers.arrayElements(owners, numOwners);
    if (numOwners === 1) {
      await prisma.assetOwner.create({
        data: { assetId: asset.assetId, ownerId: selectedOwners[0].ownerId, ownershipPercentage: '100.00' },
      });
    } else {
      const split = faker.number.int({ min: 20, max: 80 });
      await prisma.assetOwner.create({
        data: { assetId: asset.assetId, ownerId: selectedOwners[0].ownerId, ownershipPercentage: split.toFixed(2) },
      });
      await prisma.assetOwner.create({
        data: { assetId: asset.assetId, ownerId: selectedOwners[1].ownerId, ownershipPercentage: (100 - split).toFixed(2) },
      });
    }

    // Appraisal history — 2-3 years
    const numAppraisals = faker.number.int({ min: 2, max: 3 });
    let runningValue = bookValue;
    for (let y = numAppraisals; y >= 1; y--) {
      runningValue = runningValue / faker.number.float({ min: 1.02, max: 1.08 });
      await prisma.assetAppraisal.create({
        data: {
          assetId: asset.assetId,
          appraisedValue: runningValue.toFixed(2),
          appraisalYear: 2026 - y,
          appraisalDate: faker.date.past({ years: y }),
          appraiser: faker.helpers.arrayElement(['CBRE', 'JLL', 'Savills', 'Cushman & Wakefield']),
        },
      });
    }

    // Energy certificate — 70% of assets
    if (faker.datatype.boolean({ probability: 0.7 })) {
      await prisma.energyCertificate.create({
        data: {
          assetId: asset.assetId,
          reference: `SCE-${faker.string.alphanumeric(8).toUpperCase()}`,
          class: faker.helpers.arrayElement(ENERGY_CLASSES),
          validUntil: faker.date.future({ years: 5 }),
          issuedOn: faker.date.past({ years: 3 }),
        },
      });
    }

    // Documents — a handful of doc types per asset
    const docTypes = faker.helpers.arrayElements(
      Object.values(AssetDocumentType),
      faker.number.int({ min: 3, max: 6 }),
    );
    for (const docType of docTypes) {
      await prisma.assetDocument.create({
        data: {
          assetId: asset.assetId,
          docType: docType as AssetDocumentType,
          isAvailable: faker.datatype.boolean({ probability: 0.75 }),
        },
      });
    }

    // Amenities — 1:1
    await prisma.assetAmenity.create({
      data: {
        assetId: asset.assetId,
        balcony: faker.datatype.boolean(),
        office: faker.datatype.boolean(),
        laundry: faker.datatype.boolean({ probability: 0.3 }),
        terrace: faker.datatype.boolean({ probability: 0.3 }),
        garage: faker.datatype.boolean({ probability: 0.4 }),
        parkingSpot: faker.datatype.boolean({ probability: 0.5 }),
        suites: faker.number.int({ min: 0, max: 4 }),
        waterHeater: faker.datatype.boolean(),
        solarPanels: faker.datatype.boolean({ probability: 0.15 }),
        autoGate: faker.datatype.boolean({ probability: 0.2 }),
        heatPump: faker.datatype.boolean({ probability: 0.3 }),
        wallbox: faker.datatype.boolean({ probability: 0.1 }),
        centralHeating: faker.datatype.boolean({ probability: 0.4 }),
        airConditioning: faker.datatype.boolean({ probability: 0.6 }),
        equippedKitchen: faker.datatype.boolean({ probability: 0.5 }),
        doorman: faker.datatype.boolean({ probability: 0.2 }),
        cctv: faker.datatype.boolean({ probability: 0.4 }),
        homeAutomation: faker.datatype.boolean({ probability: 0.1 }),
      },
    });
  }
  console.log(`✓ ${assets.length} assets (+ owners, appraisals, energy certs, docs, amenities)`);

  // ─── CONDO ASSETS + PAYMENTS ────────────────────────────────────────────
  // Attach ~40% of assets to a condominium (typically RES/OFF property types)
  const condoEligible = assets.filter((a) => ['RES', 'OFF'].includes(a.classCode));
  const condoAssetsSelected = faker.helpers.arrayElements(
    condoEligible,
    Math.max(1, Math.floor(condoEligible.length * 0.4)),
  );
  for (const asset of condoAssetsSelected) {
    const condo = faker.helpers.arrayElement(condominiums);
    const quota = Number(randomDecimal(30, 250));
    const reserve = Number(randomDecimal(5, 40));
    await prisma.condoAsset.create({
      data: {
        condoId: condo.condoId,
        assetId: asset.assetId,
        quota: quota.toFixed(2),
        reserveFundMonthly: reserve.toFixed(2),
        totalMonthlyFee: (quota + reserve).toFixed(2),
      },
    });

    // 24 months of condo payments
    const today = monthStart(new Date());
    for (let m = BILLING_MONTHS_BACK; m >= 0; m--) {
      const paymentMonth = addMonths(today, -m);
      const amountDue = quota + reserve;
      const statusOptions =
        m === 0
          ? [
              { value: 'PAID', weight: 8 },
              { value: 'OVERDUE', weight: 1 },
              { value: 'SCHEDULED', weight: 3 },
            ]
          : [
              { value: 'PAID', weight: 8 },
              { value: 'OVERDUE', weight: 1 },
            ];
      const status = faker.helpers.weightedArrayElement(statusOptions) as CondoPaymentStatus;
      await prisma.condoPayment.create({
        data: {
          condoId: condo.condoId,
          assetId: asset.assetId,
          paymentMonth,
          amountDue: amountDue.toFixed(2),
          amountPaid: status === 'PAID' ? amountDue.toFixed(2) : status === 'OVERDUE' ? '0.00' : '0.00',
          status,
          paidOn: status === 'PAID' ? faker.date.soon({ days: 10, refDate: paymentMonth }) : null,
        },
      });
    }
  }
  console.log(`✓ Condo terms + 24mo payment history for ${condoAssetsSelected.length} assets`);

  // ─── LEASES (+ lease assets, base rents, docs, rent billings) ──────────
  const leasableAssets = assets.filter((a) => ['LEASED', 'OCCUPIED'].includes(a.state));
  let leaseCount = 0;
  for (const asset of leasableAssets) {
    const tenant = faker.helpers.arrayElement(tenants);
    const leaseStart = faker.date.past({ years: 3 });
    const termType = faker.helpers.arrayElement(['RENEWABLE', 'NON_RENEWABLE', 'FIXED_TERM']) as LeaseTermType;
    const baseRent = Number(randomDecimal(400, 8000));

    const lease = await prisma.lease.create({
      data: {
        contractCode: `LC-${faker.string.alphanumeric(6).toUpperCase()}`,
        tenantId: tenant.tenantId,
        leaseStart,
        leaseEnd: termType === 'FIXED_TERM' ? faker.date.future({ years: 3, refDate: leaseStart }) : null,
        termType,
        initialTermMonths: faker.helpers.arrayElement([12, 24, 36, 60]),
        renewalTermMonths: termType === 'RENEWABLE' ? 12 : null,
        breakTermMonths: faker.helpers.arrayElement([3, 6, null]),
        depositAmount: (baseRent * 2).toFixed(2),
      },
    });
    leaseCount++;

    await prisma.leaseAsset.create({
      data: {
        leaseId: lease.leaseId,
        assetId: asset.assetId,
        baseRent: baseRent.toFixed(2),
      },
    });

    // Base rent by year (simple: flat, or +3% escalation for older leases)
    const startYear = leaseStart.getUTCFullYear();
    for (let y = startYear; y <= 2026; y++) {
      const yearsElapsed = y - startYear;
      const escalated = baseRent * Math.pow(1.03, yearsElapsed);
      await prisma.leaseAssetBaseRent.create({
        data: {
          leaseId: lease.leaseId,
          assetId: asset.assetId,
          year: y,
          baseRent: escalated.toFixed(2),
        },
      });
    }

    // Lease documents
    const docTypes = faker.helpers.arrayElements(Object.values(LeaseDocumentType), faker.number.int({ min: 1, max: 3 }));
    for (const docType of docTypes) {
      await prisma.leaseDocument.create({
        data: {
          leaseId: lease.leaseId,
          docType: docType as LeaseDocumentType,
          isAvailable: faker.datatype.boolean({ probability: 0.8 }),
        },
      });
    }

    // Rent billing history — from lease start (or 24mo back, whichever later) to today
    const today = monthStart(new Date());
    const earliestBilling = monthStart(leaseStart) > addMonths(today, -BILLING_MONTHS_BACK)
      ? monthStart(leaseStart)
      : addMonths(today, -BILLING_MONTHS_BACK);

    let cursor = earliestBilling;
    while (cursor <= today) {
      const monthsElapsed = (cursor.getUTCFullYear() - startYear) * 12 + cursor.getUTCMonth() - leaseStart.getUTCMonth();
      const yearsElapsed = Math.floor(monthsElapsed / 12);
      const amountDue = baseRent * Math.pow(1.03, Math.max(0, yearsElapsed));
      const isCurrentMonth = cursor.getTime() === today.getTime();
      const rentStatusOptions = isCurrentMonth
        ? [
            { value: 'PAID', weight: 8 },
            { value: 'OVERDUE', weight: 1 },
            { value: 'WAIVED', weight: 0.5 },
            { value: 'SCHEDULED', weight: 3 },
          ]
        : [
            { value: 'PAID', weight: 8 },
            { value: 'OVERDUE', weight: 1 },
            { value: 'WAIVED', weight: 0.5 },
          ];
      const status = faker.helpers.weightedArrayElement(rentStatusOptions) as BillingStatus;

      await prisma.rentBilling.create({
        data: {
          leaseId: lease.leaseId,
          assetId: asset.assetId,
          billingMonth: cursor,
          amountDue: amountDue.toFixed(2),
          amountPaid: status === 'PAID' ? amountDue.toFixed(2) : '0.00',
          currency: 'EUR',
          status,
          paidOn: status === 'PAID' ? faker.date.soon({ days: 8, refDate: cursor }) : null,
        },
      });
      cursor = addMonths(cursor, 1);
    }
  }
  console.log(`✓ ${leaseCount} leases (+ lease assets, base rents, documents, rent billing history)`);

  console.log('\nSeed complete.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });