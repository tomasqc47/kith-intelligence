/*
  Warnings:

  - You are about to drop the column `notes` on the `asset_appraisals` table. All the data in the column will be lost.
  - You are about to drop the column `description` on the `asset_classes` table. All the data in the column will be lost.
  - You are about to drop the column `country` on the `assets` table. All the data in the column will be lost.
  - You are about to drop the column `owner_id` on the `assets` table. All the data in the column will be lost.
  - You are about to drop the column `region` on the `assets` table. All the data in the column will be lost.
  - You are about to drop the column `sub_region_1` on the `assets` table. All the data in the column will be lost.
  - You are about to drop the column `sub_region_2` on the `assets` table. All the data in the column will be lost.
  - You are about to drop the column `google_maps_url` on the `developments` table. All the data in the column will be lost.
  - You are about to drop the column `latitude` on the `developments` table. All the data in the column will be lost.
  - You are about to drop the column `longitude` on the `developments` table. All the data in the column will be lost.
  - You are about to drop the column `owner_id` on the `developments` table. All the data in the column will be lost.
  - You are about to drop the column `monthly_rent` on the `lease_assets` table. All the data in the column will be lost.
  - You are about to drop the column `billing_month_year` on the `rent_billings` table. All the data in the column will be lost.
  - You are about to drop the column `notes` on the `tenants` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[lease_id,asset_id,billing_month]` on the table `rent_billings` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `base_rent` to the `lease_assets` table without a default value. This is not possible if the table is not empty.
  - Added the required column `billing_month` to the `rent_billings` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "CondoPaymentStatus" AS ENUM ('SCHEDULED', 'PAID', 'OVERDUE', 'WAIVED');

-- CreateEnum
CREATE TYPE "AssetDocumentType" AS ENUM ('CRP', 'CPR', 'CPU', 'TECHNICAL_SHEET', 'FINAL_DRAWINGS', 'TOPOGRAPHIC_PLAN', 'LOCATION_PLAN', 'USE_PERMIT', 'EXEMPTION_LU', 'SUBDIVISION_LICENSE', 'PIP', 'ENERGY_CERTIFICATE', 'CONDO_ATAS');

-- CreateEnum
CREATE TYPE "LeaseDocumentType" AS ENUM ('LEASE_CONTRACT', 'BUDGET_ESTIMATES', 'OCCURRENCES', 'NOTIFICATIONS');

-- DropForeignKey
ALTER TABLE "assets" DROP CONSTRAINT "assets_owner_id_fkey";

-- DropForeignKey
ALTER TABLE "developments" DROP CONSTRAINT "developments_owner_id_fkey";

-- DropIndex
DROP INDEX "assets_owner_id_idx";

-- DropIndex
DROP INDEX "assets_region_sub_region_1_sub_region_2_idx";

-- DropIndex
DROP INDEX "rent_billings_asset_id_billing_month_year_idx";

-- DropIndex
DROP INDEX "rent_billings_lease_id_asset_id_billing_month_year_key";

-- DropIndex
DROP INDEX "rent_billings_lease_id_billing_month_year_idx";

-- AlterTable
ALTER TABLE "asset_appraisals" DROP COLUMN "notes";

-- AlterTable
ALTER TABLE "asset_classes" DROP COLUMN "description";

-- AlterTable
ALTER TABLE "assets" DROP COLUMN "country",
DROP COLUMN "owner_id",
DROP COLUMN "region",
DROP COLUMN "sub_region_1",
DROP COLUMN "sub_region_2",
ADD COLUMN     "appraisal_date" TIMESTAMP(3),
ADD COLUMN     "appraisal_value" DECIMAL(14,2),
ADD COLUMN     "construction_year" INTEGER,
ADD COLUMN     "covered_area_sqm" DECIMAL(12,2),
ADD COLUMN     "footprint_area_sqm" DECIMAL(12,2),
ADD COLUMN     "land_area_sqm" DECIMAL(12,2),
ADD COLUMN     "net_area_sqm" DECIMAL(12,2),
ADD COLUMN     "ok_to_sell" BOOLEAN,
ADD COLUMN     "previous_tax_reg_number" TEXT,
ADD COLUMN     "strategy" TEXT,
ADD COLUMN     "uncovered_area_sqm" DECIMAL(12,2);

-- AlterTable
ALTER TABLE "developments" DROP COLUMN "google_maps_url",
DROP COLUMN "latitude",
DROP COLUMN "longitude",
DROP COLUMN "owner_id",
ADD COLUMN     "country" TEXT NOT NULL DEFAULT 'PT',
ADD COLUMN     "region" TEXT,
ADD COLUMN     "street_address" TEXT,
ADD COLUMN     "sub_region_1" TEXT,
ADD COLUMN     "sub_region_2" TEXT;

-- AlterTable
ALTER TABLE "lease_assets" DROP COLUMN "monthly_rent",
ADD COLUMN     "base_rent" DECIMAL(12,2) NOT NULL;

-- AlterTable
ALTER TABLE "rent_billings" DROP COLUMN "billing_month_year",
ADD COLUMN     "billing_month" TIMESTAMP(3) NOT NULL;

-- AlterTable
ALTER TABLE "tenants" DROP COLUMN "notes",
ADD COLUMN     "email" TEXT,
ADD COLUMN     "phone" TEXT;

-- CreateTable
CREATE TABLE "condominiums" (
    "condo_id" BIGSERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "nif" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "condominiums_pkey" PRIMARY KEY ("condo_id")
);

-- CreateTable
CREATE TABLE "asset_owners" (
    "asset_id" BIGINT NOT NULL,
    "owner_id" BIGINT NOT NULL,
    "ownership_percentage" DECIMAL(5,2),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "asset_owners_pkey" PRIMARY KEY ("asset_id","owner_id")
);

-- CreateTable
CREATE TABLE "asset_documents" (
    "document_id" BIGSERIAL NOT NULL,
    "asset_id" BIGINT NOT NULL,
    "doc_type" "AssetDocumentType" NOT NULL,
    "is_available" BOOLEAN NOT NULL DEFAULT false,
    "file_url" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "asset_documents_pkey" PRIMARY KEY ("document_id")
);

-- CreateTable
CREATE TABLE "asset_amenities" (
    "asset_id" BIGINT NOT NULL,
    "balcony" BOOLEAN NOT NULL DEFAULT false,
    "office" BOOLEAN NOT NULL DEFAULT false,
    "laundry" BOOLEAN NOT NULL DEFAULT false,
    "terrace" BOOLEAN NOT NULL DEFAULT false,
    "garage" BOOLEAN NOT NULL DEFAULT false,
    "parking_spot" BOOLEAN NOT NULL DEFAULT false,
    "suites" INTEGER,
    "condo_room" BOOLEAN NOT NULL DEFAULT false,
    "water_heater" BOOLEAN NOT NULL DEFAULT false,
    "solar_panels" BOOLEAN NOT NULL DEFAULT false,
    "auto_gate" BOOLEAN NOT NULL DEFAULT false,
    "heat_pump" BOOLEAN NOT NULL DEFAULT false,
    "wallbox" BOOLEAN NOT NULL DEFAULT false,
    "central_heating" BOOLEAN NOT NULL DEFAULT false,
    "air_conditioning" BOOLEAN NOT NULL DEFAULT false,
    "equipped_kitchen" BOOLEAN NOT NULL DEFAULT false,
    "doorman" BOOLEAN NOT NULL DEFAULT false,
    "cctv" BOOLEAN NOT NULL DEFAULT false,
    "home_automation" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "asset_amenities_pkey" PRIMARY KEY ("asset_id")
);

-- CreateTable
CREATE TABLE "condo_assets" (
    "condo_id" BIGINT NOT NULL,
    "asset_id" BIGINT NOT NULL,
    "quota" DECIMAL(12,2),
    "reserve_fund_monthly" DECIMAL(12,2),
    "total_monthly_fee" DECIMAL(12,2),
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "condo_assets_pkey" PRIMARY KEY ("condo_id","asset_id")
);

-- CreateTable
CREATE TABLE "condo_payments" (
    "payment_id" BIGSERIAL NOT NULL,
    "condo_id" BIGINT NOT NULL,
    "asset_id" BIGINT NOT NULL,
    "payment_month" TIMESTAMP(3) NOT NULL,
    "amount_due" DECIMAL(12,2) NOT NULL,
    "amount_paid" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "status" "CondoPaymentStatus" NOT NULL DEFAULT 'SCHEDULED',
    "paid_on" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "condo_payments_pkey" PRIMARY KEY ("payment_id")
);

-- CreateTable
CREATE TABLE "lease_documents" (
    "document_id" BIGSERIAL NOT NULL,
    "lease_id" BIGINT NOT NULL,
    "doc_type" "LeaseDocumentType" NOT NULL,
    "is_available" BOOLEAN NOT NULL DEFAULT false,
    "file_url" TEXT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lease_documents_pkey" PRIMARY KEY ("document_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "condominiums_nif_key" ON "condominiums"("nif");

-- CreateIndex
CREATE INDEX "asset_owners_owner_id_idx" ON "asset_owners"("owner_id");

-- CreateIndex
CREATE INDEX "asset_documents_asset_id_idx" ON "asset_documents"("asset_id");

-- CreateIndex
CREATE UNIQUE INDEX "asset_documents_asset_id_doc_type_key" ON "asset_documents"("asset_id", "doc_type");

-- CreateIndex
CREATE INDEX "condo_assets_asset_id_idx" ON "condo_assets"("asset_id");

-- CreateIndex
CREATE INDEX "condo_payments_condo_id_payment_month_idx" ON "condo_payments"("condo_id", "payment_month" DESC);

-- CreateIndex
CREATE INDEX "condo_payments_asset_id_payment_month_idx" ON "condo_payments"("asset_id", "payment_month" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "condo_payments_condo_id_asset_id_payment_month_key" ON "condo_payments"("condo_id", "asset_id", "payment_month");

-- CreateIndex
CREATE INDEX "lease_documents_lease_id_idx" ON "lease_documents"("lease_id");

-- CreateIndex
CREATE UNIQUE INDEX "lease_documents_lease_id_doc_type_key" ON "lease_documents"("lease_id", "doc_type");

-- CreateIndex
CREATE INDEX "rent_billings_asset_id_billing_month_idx" ON "rent_billings"("asset_id", "billing_month" DESC);

-- CreateIndex
CREATE INDEX "rent_billings_lease_id_billing_month_idx" ON "rent_billings"("lease_id", "billing_month" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "rent_billings_lease_id_asset_id_billing_month_key" ON "rent_billings"("lease_id", "asset_id", "billing_month");

-- AddForeignKey
ALTER TABLE "asset_owners" ADD CONSTRAINT "asset_owners_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("asset_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_owners" ADD CONSTRAINT "asset_owners_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "owners"("owner_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_documents" ADD CONSTRAINT "asset_documents_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("asset_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asset_amenities" ADD CONSTRAINT "asset_amenities_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("asset_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "condo_assets" ADD CONSTRAINT "condo_assets_condo_id_fkey" FOREIGN KEY ("condo_id") REFERENCES "condominiums"("condo_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "condo_assets" ADD CONSTRAINT "condo_assets_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("asset_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "condo_payments" ADD CONSTRAINT "condo_payments_condo_id_fkey" FOREIGN KEY ("condo_id") REFERENCES "condominiums"("condo_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "condo_payments" ADD CONSTRAINT "condo_payments_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "assets"("asset_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lease_documents" ADD CONSTRAINT "lease_documents_lease_id_fkey" FOREIGN KEY ("lease_id") REFERENCES "leases"("lease_id") ON DELETE CASCADE ON UPDATE CASCADE;
