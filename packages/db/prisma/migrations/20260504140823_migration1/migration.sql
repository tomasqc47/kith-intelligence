-- CreateEnum
CREATE TYPE "AssetState" AS ENUM ('LEASED', 'VACANT', 'OCCUPIED', 'BAILMENT', 'CEDED', 'LITIGATION', 'CONDITIONED', 'CPCV', 'NEW_PROJECT', 'OPEN_SPACE');

-- CreateEnum
CREATE TYPE "LeaseTermType" AS ENUM ('RENEWABLE', 'NON_RENEWABLE', 'FIXED_TERM');

-- CreateEnum
CREATE TYPE "PropertyType" AS ENUM ('SERVICES', 'COMMERCIAL', 'RESIDENTIAL', 'INDUSTRIAL_LOGISTICS', 'HOSPITALITY', 'LAND');

-- CreateEnum
CREATE TYPE "EnergyClass" AS ENUM ('A_PLUS', 'A', 'B', 'B_MINUS', 'C', 'D', 'E', 'F', 'G');

-- CreateEnum
CREATE TYPE "BillingStatus" AS ENUM ('SCHEDULED', 'INVOICED', 'PAID', 'OVERDUE', 'WAIVED');

-- CreateTable
CREATE TABLE "asset_classes" (
    "code" TEXT NOT NULL,
    "name_pt" TEXT NOT NULL,
    "name_en" TEXT NOT NULL,
    "description" TEXT,

    CONSTRAINT "asset_classes_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "owners" (
    "owner_id" BIGSERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "owners_pkey" PRIMARY KEY ("owner_id")
);

-- CreateTable
CREATE TABLE "cost_centers" (
    "cost_center_id" BIGSERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "annual_budget" DECIMAL(14,2),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cost_centers_pkey" PRIMARY KEY ("cost_center_id")
);

-- CreateTable
CREATE TABLE "developments" (
    "development_id" BIGSERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "owner_id" BIGINT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "google_maps_url" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "developments_pkey" PRIMARY KEY ("development_id")
);

-- CreateTable
CREATE TABLE "tenants" (
    "tenant_id" BIGSERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "sap_client_id" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenants_pkey" PRIMARY KEY ("tenant_id")
);

-- CreateTable
CREATE TABLE "assets" (
    "asset_id" BIGSERIAL NOT NULL,
    "moai_code" TEXT NOT NULL,
    "asset_class_code" TEXT NOT NULL,
    "property_type" "PropertyType" NOT NULL,
    "state" "AssetState" NOT NULL DEFAULT 'VACANT',
    "owner_id" BIGINT NOT NULL,
    "cost_center_id" BIGINT,
    "development_id" BIGINT,
    "lot" TEXT,
    "floor" TEXT,
    "street_address" TEXT,
    "postal_code" TEXT,
    "country" TEXT NOT NULL DEFAULT 'PT',
    "region" TEXT,
    "sub_region_1" TEXT,
    "sub_region_2" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "google_maps_url" TEXT,
    "gross_floor_area_sqm" DECIMAL(12,2),
    "property_tax_record" TEXT,
    "taxable_value" DECIMAL(14,2),
    "annual_imi_value" DECIMAL(14,2),
    "imi_tax_rate" DECIMAL(6,4),
    "imi_installments" INTEGER,
    "book_value" DECIMAL(14,2),
    "selling_price" DECIMAL(14,2),
    "asset_value" DECIMAL(14,2),
    "impairments" DECIMAL(14,2),
    "monthly_condo_cost" DECIMAL(12,2),
    "annual_insurance" DECIMAL(12,2),
    "annual_maintenance_cost" DECIMAL(12,2),
    "property_use" TEXT,
    "description" TEXT,
    "observations" TEXT,
    "financing_guarantee" BOOLEAN NOT NULL DEFAULT false,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "assets_pkey" PRIMARY KEY ("asset_id")
);

-- CreateTable
CREATE TABLE "asset_appraisals" (
    "appraisal_id" BIGSERIAL NOT NULL,
    "asset_id" BIGINT NOT NULL,
    "appraised_value" DECIMAL(14,2) NOT NULL,
    "appraisal_year" INTEGER NOT NULL,
    "appraisal_date" TIMESTAMP(3),
    "appraiser" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "asset_appraisals_pkey" PRIMARY KEY ("appraisal_id")
);

-- CreateTable
CREATE TABLE "energy_certificates" (
    "certificate_id" BIGSERIAL NOT NULL,
    "asset_id" BIGINT NOT NULL,
    "reference" TEXT NOT NULL,
    "class" "EnergyClass" NOT NULL,
    "valid_until" TIMESTAMP(3) NOT NULL,
    "issued_on" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "energy_certificates_pkey" PRIMARY KEY ("certificate_id")
);

-- CreateTable
CREATE TABLE "leases" (
    "lease_id" BIGSERIAL NOT NULL,
    "contract_code" TEXT,
    "tenant_id" BIGINT NOT NULL,
    "lease_start" TIMESTAMP(3) NOT NULL,
    "lease_end" TIMESTAMP(3),
    "term_type" "LeaseTermType" NOT NULL,
    "initial_term_months" INTEGER,
    "renewal_term_months" INTEGER,
    "break_term_months" INTEGER,
    "terms_description" TEXT,
    "deposit_amount" DECIMAL(12,2),
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "leases_pkey" PRIMARY KEY ("lease_id")
);

-- CreateTable
CREATE TABLE "lease_assets" (
    "lease_id" BIGINT NOT NULL,
    "asset_id" BIGINT NOT NULL,
    "monthly_rent" DECIMAL(12,2) NOT NULL,
    "rent_currency" TEXT NOT NULL DEFAULT 'EUR',
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lease_assets_pkey" PRIMARY KEY ("lease_id","asset_id")
);

-- CreateTable
CREATE TABLE "rent_billings" (
    "billing_id" BIGSERIAL NOT NULL,
    "lease_id" BIGINT NOT NULL,
    "asset_id" BIGINT NOT NULL,
    "billing_month_year" TIMESTAMP(3) NOT NULL,
    "amount_due" DECIMAL(12,2) NOT NULL,
    "amount_paid" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "status" "BillingStatus" NOT NULL DEFAULT 'SCHEDULED',
    "paid_on" TIMESTAMP(3),
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "rent_billings_pkey" PRIMARY KEY ("billing_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "owners_code_key" ON "owners"("code");

-- CreateIndex
CREATE UNIQUE INDEX "cost_centers_code_key" ON "cost_centers"("code");

-- CreateIndex
CREATE UNIQUE INDEX "developments_name_key" ON "developments"("name");

-- CreateIndex
CREATE UNIQUE INDEX "tenants_sap_client_id_key" ON "tenants"("sap_client_id");

-- CreateIndex
CREATE UNIQUE INDEX "assets_moai_code_key" ON "assets"("moai_code");

-- CreateIndex
CREATE INDEX "assets_owner_id_idx" ON "assets"("owner_id");

-- CreateIndex
CREATE INDEX "assets_cost_center_id_idx" ON "assets"("cost_center_id");

-- CreateIndex
CREATE INDEX "assets_development_id_idx" ON "assets"("development_id");

-- CreateIndex
CREATE INDEX "assets_asset_class_code_idx" ON "assets"("asset_class_code");

-- CreateIndex
CREATE INDEX "assets_state_idx" ON "assets"("state");

-- CreateIndex
CREATE INDEX "assets_property_type_idx" ON "assets"("property_type");

-- CreateIndex
CREATE INDEX "assets_region_sub_region_1_sub_region_2_idx" ON "assets"("region", "sub_region_1", "sub_region_2");

-- CreateIndex
CREATE INDEX "assets_postal_code_idx" ON "assets"("postal_code");

-- CreateIndex
CREATE INDEX "asset_appraisals_asset_id_idx" ON "asset_appraisals"("asset_id");

-- CreateIndex
CREATE UNIQUE INDEX "asset_appraisals_asset_id_appraisal_year_key" ON "asset_appraisals"("asset_id", "appraisal_year");

-- CreateIndex
CREATE UNIQUE INDEX "energy_certificates_asset_id_key" ON "energy_certificates"("asset_id");

-- CreateIndex
CREATE INDEX "leases_tenant_id_idx" ON "leases"("tenant_id");

-- CreateIndex
CREATE UNIQUE INDEX "leases_tenant_id_contract_code_lease_start_key" ON "leases"("tenant_id", "contract_code", "lease_start");

-- CreateIndex
CREATE INDEX "lease_assets_asset_id_idx" ON "lease_assets"("asset_id");

-- CreateIndex
CREATE INDEX "rent_billings_asset_id_billing_month_year_idx" ON "rent_billings"("asset_id", "billing_month_year" DESC);

-- CreateIndex
CREATE INDEX "rent_billings_lease_id_billing_month_year_idx" ON "rent_billings"("lease_id", "billing_month_year" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "rent_billings_lease_id_asset_id_billing_month_year_key" ON "rent_billings"("lease_id", "asset_id", "billing_month_year");

-- AddForeignKey
ALTER TABLE "developments" ADD CONSTRAINT "developments_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "owners"("owner_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assets" ADD CONSTRAINT "assets_asset_class_code_fkey" FOREIGN KEY ("asset_class_code") REFERENCES "asset_classes"("code") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assets" ADD CONSTRAINT "assets_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "owners"("owner_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assets" ADD CONSTRAINT "assets_cost_center_id_fkey" FOREIGN KEY ("cost_center_id") REFERENCES "cost_centers"("cost_center_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "assets" ADD CONSTRAINT "assets_development_id_fkey" FOREIGN KEY ("development_id") REFERENCES "developments"("development_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_appraisals" ADD CONSTRAINT "asset_appraisals_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("asset_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "energy_certificates" ADD CONSTRAINT "energy_certificates_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("asset_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "leases" ADD CONSTRAINT "leases_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lease_assets" ADD CONSTRAINT "lease_assets_lease_id_fkey" FOREIGN KEY ("lease_id") REFERENCES "leases"("lease_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lease_assets" ADD CONSTRAINT "lease_assets_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("asset_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rent_billings" ADD CONSTRAINT "rent_billings_lease_id_asset_id_fkey" FOREIGN KEY ("lease_id", "asset_id") REFERENCES "lease_assets"("lease_id", "asset_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "rent_billings" ADD CONSTRAINT "rent_billings_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("asset_id") ON DELETE RESTRICT ON UPDATE CASCADE;
