-- CreateTable
CREATE TABLE "lease_asset_base_rents" (
    "lease_id" BIGINT NOT NULL,
    "asset_id" BIGINT NOT NULL,
    "year" INTEGER NOT NULL,
    "base_rent" DECIMAL(12,2) NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lease_asset_base_rents_pkey" PRIMARY KEY ("lease_id","asset_id","year")
);

-- CreateIndex
CREATE INDEX "lease_asset_base_rents_lease_id_asset_id_idx" ON "lease_asset_base_rents"("lease_id", "asset_id");

-- AddForeignKey
ALTER TABLE "lease_asset_base_rents" ADD CONSTRAINT "lease_asset_base_rents_lease_id_asset_id_fkey" FOREIGN KEY ("lease_id", "asset_id") REFERENCES "lease_assets"("lease_id", "asset_id") ON DELETE CASCADE ON UPDATE CASCADE;
