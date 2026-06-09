-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "dashboard";

-- CreateTable
CREATE TABLE "dashboard"."dim_dates" (
    "date_id" INTEGER NOT NULL,
    "year" INTEGER NOT NULL,
    "quarter" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "month_name" TEXT NOT NULL,
    "month_name_pt" TEXT NOT NULL,
    "year_month" TEXT NOT NULL,
    "is_future" BOOLEAN NOT NULL,
    "is_current_month" BOOLEAN NOT NULL,

    CONSTRAINT "dim_dates_pkey" PRIMARY KEY ("date_id")
);

-- CreateTable
CREATE TABLE "dashboard"."dim_assets" (
    "asset_id" BIGINT NOT NULL,
    "moai_code" TEXT NOT NULL,
    "company" TEXT,
    "asset_class_code" TEXT NOT NULL,
    "asset_class_name" TEXT NOT NULL,
    "property_type" TEXT NOT NULL,
    "property_use" TEXT,
    "state" TEXT NOT NULL,
    "strategy" TEXT,
    "development_id" BIGINT,
    "development_name" TEXT,
    "lot" TEXT,
    "floor" TEXT,
    "street_address" TEXT,
    "postal_code" TEXT,
    "sub_region_1" TEXT,
    "sub_region_2" TEXT,
    "region" TEXT,
    "country" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "cost_center_id" BIGINT,
    "cost_center_code" TEXT,
    "cost_center_name" TEXT,
    "gross_floor_area_sqm" DECIMAL(12,2),
    "net_area_sqm" DECIMAL(12,2),
    "land_area_sqm" DECIMAL(12,2),
    "construction_year" INTEGER,
    "book_value" DECIMAL(14,2),
    "appraisal_value" DECIMAL(14,2),
    "appraisal_date" TIMESTAMP(3),
    "selling_price" DECIMAL(14,2),
    "taxable_value" DECIMAL(14,2),
    "annual_imi_value" DECIMAL(14,2),
    "annual_insurance" DECIMAL(12,2),
    "annual_maintenance_cost" DECIMAL(12,2),
    "monthly_condo_cost" DECIMAL(12,2),
    "impairments" DECIMAL(14,2),
    "reference_value" DECIMAL(14,2),
    "ok_to_sell" BOOLEAN,
    "financing_guarantee" BOOLEAN NOT NULL DEFAULT false,
    "has_garage" BOOLEAN NOT NULL DEFAULT false,
    "has_parking_spot" BOOLEAN NOT NULL DEFAULT false,
    "has_air_conditioning" BOOLEAN NOT NULL DEFAULT false,
    "has_solar_panels" BOOLEAN NOT NULL DEFAULT false,
    "has_heat_pump" BOOLEAN NOT NULL DEFAULT false,
    "has_wallbox" BOOLEAN NOT NULL DEFAULT false,
    "has_balcony" BOOLEAN NOT NULL DEFAULT false,
    "has_terrace" BOOLEAN NOT NULL DEFAULT false,
    "has_equipped_kitchen" BOOLEAN NOT NULL DEFAULT false,
    "has_central_heating" BOOLEAN NOT NULL DEFAULT false,
    "has_cctv" BOOLEAN NOT NULL DEFAULT false,
    "has_doorman" BOOLEAN NOT NULL DEFAULT false,
    "has_home_automation" BOOLEAN NOT NULL DEFAULT false,
    "doc_available_count" INTEGER,
    "energy_class" TEXT,
    "primary_owner_code" TEXT,
    "primary_owner_name" TEXT,
    "current_tenant_id" BIGINT,
    "current_tenant_name" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dim_assets_pkey" PRIMARY KEY ("asset_id")
);

-- CreateTable
CREATE TABLE "dashboard"."dim_tenants" (
    "tenant_id" BIGINT NOT NULL,
    "name" TEXT NOT NULL,
    "sap_client_id" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dim_tenants_pkey" PRIMARY KEY ("tenant_id")
);

-- CreateTable
CREATE TABLE "dashboard"."dim_developments" (
    "development_id" BIGINT NOT NULL,
    "name" TEXT NOT NULL,
    "street_address" TEXT,
    "sub_region_1" TEXT,
    "sub_region_2" TEXT,
    "region" TEXT,
    "country" TEXT NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dim_developments_pkey" PRIMARY KEY ("development_id")
);

-- CreateTable
CREATE TABLE "dashboard"."dim_cost_centres" (
    "cost_centre_id" BIGINT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "annual_budget" DECIMAL(14,2),
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dim_cost_centres_pkey" PRIMARY KEY ("cost_centre_id")
);

-- CreateTable
CREATE TABLE "dashboard"."dim_condominiums" (
    "condo_id" BIGINT NOT NULL,
    "name" TEXT NOT NULL,
    "nif" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "dim_condominiums_pkey" PRIMARY KEY ("condo_id")
);

-- CreateTable
CREATE TABLE "dashboard"."fact_rent_billings" (
    "billing_id" BIGINT NOT NULL,
    "lease_id" BIGINT NOT NULL,
    "contract_code" TEXT,
    "asset_id" BIGINT NOT NULL,
    "tenant_id" BIGINT NOT NULL,
    "date_id" INTEGER NOT NULL,
    "billing_month" TIMESTAMP(3) NOT NULL,
    "amount_due" DECIMAL(12,2) NOT NULL,
    "amount_paid" DECIMAL(12,2) NOT NULL,
    "status" TEXT NOT NULL,
    "paid_on" TIMESTAMP(3),
    "property_type" TEXT NOT NULL,
    "asset_state" TEXT NOT NULL,
    "development_id" BIGINT,
    "cost_centre_id" BIGINT,
    "region" TEXT,
    "lease_term_type" TEXT NOT NULL,
    "lease_start" TIMESTAMP(3) NOT NULL,
    "lease_end" TIMESTAMP(3),
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fact_rent_billings_pkey" PRIMARY KEY ("billing_id")
);

-- CreateTable
CREATE TABLE "dashboard"."fact_condo_payments" (
    "payment_id" BIGINT NOT NULL,
    "condo_id" BIGINT NOT NULL,
    "asset_id" BIGINT NOT NULL,
    "date_id" INTEGER NOT NULL,
    "payment_month" TIMESTAMP(3) NOT NULL,
    "amount_due" DECIMAL(12,2) NOT NULL,
    "amount_paid" DECIMAL(12,2) NOT NULL,
    "status" TEXT NOT NULL,
    "paid_on" TIMESTAMP(3),
    "development_id" BIGINT,
    "cost_centre_id" BIGINT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fact_condo_payments_pkey" PRIMARY KEY ("payment_id")
);

-- CreateTable
CREATE TABLE "dashboard"."fact_asset_monthly_costs" (
    "id" BIGSERIAL NOT NULL,
    "asset_id" BIGINT NOT NULL,
    "date_id" INTEGER NOT NULL,
    "cost_month" TIMESTAMP(3) NOT NULL,
    "imi_monthly" DECIMAL(12,2) NOT NULL,
    "insurance_monthly" DECIMAL(12,2) NOT NULL,
    "maintenance_monthly" DECIMAL(12,2) NOT NULL,
    "condo_fee_monthly" DECIMAL(12,2) NOT NULL,
    "total_monthly_cost" DECIMAL(12,2) NOT NULL,
    "development_id" BIGINT,
    "cost_centre_id" BIGINT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fact_asset_monthly_costs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dashboard"."fact_asset_monthly_snapshots" (
    "id" BIGSERIAL NOT NULL,
    "asset_id" BIGINT NOT NULL,
    "date_id" INTEGER NOT NULL,
    "snapshot_month" TIMESTAMP(3) NOT NULL,
    "rent_due" DECIMAL(12,2) NOT NULL,
    "rent_paid" DECIMAL(12,2) NOT NULL,
    "total_cost" DECIMAL(12,2) NOT NULL,
    "asset_state" TEXT NOT NULL,
    "active_lease_id" BIGINT,
    "active_tenant_id" BIGINT,
    "active_base_rent" DECIMAL(12,2),
    "development_id" BIGINT,
    "cost_centre_id" BIGINT,
    "property_type" TEXT NOT NULL,
    "region" TEXT,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "fact_asset_monthly_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dashboard"."mart_rent_trends" (
    "id" BIGSERIAL NOT NULL,
    "asset_id" BIGINT NOT NULL,
    "lease_id" BIGINT NOT NULL,
    "tenant_id" BIGINT NOT NULL,
    "contract_code" TEXT,
    "first_billing_month" TIMESTAMP(3) NOT NULL,
    "last_billing_month" TIMESTAMP(3) NOT NULL,
    "billing_months_count" INTEGER NOT NULL,
    "slope_eur_per_month" DECIMAL(10,4) NOT NULL,
    "intercept_eur" DECIMAL(12,2) NOT NULL,
    "r_squared" DECIMAL(6,4) NOT NULL,
    "direction" TEXT NOT NULL,
    "projected_rent_12m" DECIMAL(14,2) NOT NULL,
    "avg_monthly_paid" DECIMAL(12,2) NOT NULL,
    "avg_monthly_due" DECIMAL(12,2) NOT NULL,
    "total_paid_all_time" DECIMAL(14,2) NOT NULL,
    "total_lost_all_time" DECIMAL(14,2) NOT NULL,
    "computed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mart_rent_trends_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dashboard"."mart_vacancy_periods" (
    "id" BIGSERIAL NOT NULL,
    "asset_id" BIGINT NOT NULL,
    "vacancy_type" TEXT NOT NULL,
    "start_date" TIMESTAMP(3) NOT NULL,
    "end_date" TIMESTAMP(3),
    "duration_months" DECIMAL(6,1) NOT NULL,
    "is_ongoing" BOOLEAN NOT NULL,
    "holding_cost_total" DECIMAL(14,2) NOT NULL,
    "rent_lost_total" DECIMAL(14,2) NOT NULL,
    "preceding_lease_id" BIGINT,
    "following_lease_id" BIGINT,
    "computed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mart_vacancy_periods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dashboard"."mart_lease_expiry" (
    "id" BIGSERIAL NOT NULL,
    "lease_id" BIGINT NOT NULL,
    "asset_id" BIGINT NOT NULL,
    "tenant_id" BIGINT NOT NULL,
    "contract_code" TEXT,
    "lease_start" TIMESTAMP(3) NOT NULL,
    "lease_end" TIMESTAMP(3),
    "term_type" TEXT NOT NULL,
    "is_active" BOOLEAN NOT NULL,
    "months_remaining" DECIMAL(6,1),
    "current_base_rent" DECIMAL(12,2) NOT NULL,
    "deposit_amount" DECIMAL(12,2),
    "projected_remaining_income" DECIMAL(14,2),
    "renewal_likelihood" TEXT,
    "computed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mart_lease_expiry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dashboard"."mart_asset_scores" (
    "asset_id" BIGINT NOT NULL,
    "current_vacancy_months" DECIMAL(6,1) NOT NULL,
    "total_vacancy_months" DECIMAL(6,1) NOT NULL,
    "holding_cost_since_vacant" DECIMAL(14,2) NOT NULL,
    "annual_holding_cost" DECIMAL(14,2) NOT NULL,
    "reference_value" DECIMAL(14,2),
    "break_even_months" DECIMAL(6,1),
    "sell_score" DECIMAL(5,2) NOT NULL,
    "sell_recommendation" TEXT NOT NULL,
    "ok_to_sell" BOOLEAN,
    "financing_guarantee" BOOLEAN NOT NULL,
    "income_stability_score" DECIMAL(5,2) NOT NULL,
    "income_stability_label" TEXT NOT NULL,
    "total_billed_months" INTEGER NOT NULL,
    "paid_months_count" INTEGER NOT NULL,
    "overdue_months_count" INTEGER NOT NULL,
    "waived_months_count" INTEGER NOT NULL,
    "payment_consistency_pct" DECIMAL(5,2) NOT NULL,
    "computed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mart_asset_scores_pkey" PRIMARY KEY ("asset_id")
);

-- CreateTable
CREATE TABLE "dashboard"."mart_amenity_impact" (
    "id" BIGSERIAL NOT NULL,
    "amenity_key" TEXT NOT NULL,
    "assets_with_amenity" INTEGER NOT NULL,
    "assets_without_amenity" INTEGER NOT NULL,
    "avg_rent_sqm_with" DECIMAL(10,4),
    "avg_rent_sqm_without" DECIMAL(10,4),
    "rent_sqm_delta" DECIMAL(10,4),
    "rent_sqm_delta_pct" DECIMAL(6,2),
    "property_type_filter" TEXT,
    "computed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "asset_id" BIGINT,

    CONSTRAINT "mart_amenity_impact_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dashboard"."mart_asset_tenant_history" (
    "id" BIGSERIAL NOT NULL,
    "asset_id" BIGINT NOT NULL,
    "tenant_id" BIGINT NOT NULL,
    "lease_id" BIGINT NOT NULL,
    "contract_code" TEXT,
    "lease_start" TIMESTAMP(3) NOT NULL,
    "lease_end" TIMESTAMP(3),
    "term_type" TEXT NOT NULL,
    "is_current" BOOLEAN NOT NULL,
    "total_months_billed" INTEGER NOT NULL,
    "total_months_paid" INTEGER NOT NULL,
    "total_amount_paid" DECIMAL(14,2) NOT NULL,
    "total_amount_lost" DECIMAL(14,2) NOT NULL,
    "avg_monthly_rent" DECIMAL(12,2) NOT NULL,
    "first_rent" DECIMAL(12,2) NOT NULL,
    "last_rent" DECIMAL(12,2) NOT NULL,
    "computed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mart_asset_tenant_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dashboard"."mart_asset_value_history" (
    "id" BIGSERIAL NOT NULL,
    "asset_id" BIGINT NOT NULL,
    "appraisal_year" INTEGER NOT NULL,
    "appraisal_date" TIMESTAMP(3),
    "appraised_value" DECIMAL(14,2) NOT NULL,
    "appraiser" TEXT,
    "cagr_from_previous" DECIMAL(8,4),
    "years_since_previous" DECIMAL(4,1),
    "cagr_from_first" DECIMAL(8,4),
    "years_since_first" DECIMAL(4,1),
    "book_value_at_appraisal" DECIMAL(14,2),
    "surplus_over_book" DECIMAL(14,2),
    "computed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mart_asset_value_history_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "dashboard"."mart_total_return" (
    "asset_id" BIGINT NOT NULL,
    "reference_value" DECIMAL(14,2),
    "annual_rent_due" DECIMAL(14,2),
    "annual_rent_paid" DECIMAL(14,2),
    "annual_total_costs" DECIMAL(14,2),
    "annual_imi" DECIMAL(14,2),
    "annual_noi" DECIMAL(14,2),
    "first_appraisal_value" DECIMAL(14,2),
    "latest_appraisal_value" DECIMAL(14,2),
    "appraisal_span_years" DECIMAL(4,1),
    "capital_appreciation_pct" DECIMAL(8,4),
    "total_return_pct" DECIMAL(8,4),
    "computed_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mart_total_return_pkey" PRIMARY KEY ("asset_id")
);

-- CreateTable
CREATE TABLE "dashboard"."etl_runs" (
    "run_id" BIGSERIAL NOT NULL,
    "started_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMP(3),
    "status" TEXT NOT NULL DEFAULT 'RUNNING',
    "rows_upserted" JSONB,
    "error_message" TEXT,
    "triggered_by" TEXT,

    CONSTRAINT "etl_runs_pkey" PRIMARY KEY ("run_id")
);

-- CreateIndex
CREATE UNIQUE INDEX "dim_assets_moai_code_key" ON "dashboard"."dim_assets"("moai_code");

-- CreateIndex
CREATE INDEX "dim_assets_state_idx" ON "dashboard"."dim_assets"("state");

-- CreateIndex
CREATE INDEX "dim_assets_property_type_idx" ON "dashboard"."dim_assets"("property_type");

-- CreateIndex
CREATE INDEX "dim_assets_development_id_idx" ON "dashboard"."dim_assets"("development_id");

-- CreateIndex
CREATE INDEX "dim_assets_cost_center_id_idx" ON "dashboard"."dim_assets"("cost_center_id");

-- CreateIndex
CREATE INDEX "dim_assets_region_idx" ON "dashboard"."dim_assets"("region");

-- CreateIndex
CREATE INDEX "dim_assets_ok_to_sell_idx" ON "dashboard"."dim_assets"("ok_to_sell");

-- CreateIndex
CREATE UNIQUE INDEX "dim_tenants_sap_client_id_key" ON "dashboard"."dim_tenants"("sap_client_id");

-- CreateIndex
CREATE UNIQUE INDEX "dim_developments_name_key" ON "dashboard"."dim_developments"("name");

-- CreateIndex
CREATE UNIQUE INDEX "dim_cost_centres_code_key" ON "dashboard"."dim_cost_centres"("code");

-- CreateIndex
CREATE INDEX "fact_rent_billings_asset_id_billing_month_idx" ON "dashboard"."fact_rent_billings"("asset_id", "billing_month" DESC);

-- CreateIndex
CREATE INDEX "fact_rent_billings_tenant_id_billing_month_idx" ON "dashboard"."fact_rent_billings"("tenant_id", "billing_month" DESC);

-- CreateIndex
CREATE INDEX "fact_rent_billings_date_id_idx" ON "dashboard"."fact_rent_billings"("date_id");

-- CreateIndex
CREATE INDEX "fact_rent_billings_status_idx" ON "dashboard"."fact_rent_billings"("status");

-- CreateIndex
CREATE INDEX "fact_rent_billings_development_id_billing_month_idx" ON "dashboard"."fact_rent_billings"("development_id", "billing_month" DESC);

-- CreateIndex
CREATE INDEX "fact_rent_billings_cost_centre_id_billing_month_idx" ON "dashboard"."fact_rent_billings"("cost_centre_id", "billing_month" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "fact_rent_billings_lease_id_asset_id_billing_month_key" ON "dashboard"."fact_rent_billings"("lease_id", "asset_id", "billing_month");

-- CreateIndex
CREATE INDEX "fact_condo_payments_asset_id_payment_month_idx" ON "dashboard"."fact_condo_payments"("asset_id", "payment_month" DESC);

-- CreateIndex
CREATE INDEX "fact_condo_payments_condo_id_payment_month_idx" ON "dashboard"."fact_condo_payments"("condo_id", "payment_month" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "fact_condo_payments_condo_id_asset_id_payment_month_key" ON "dashboard"."fact_condo_payments"("condo_id", "asset_id", "payment_month");

-- CreateIndex
CREATE INDEX "fact_asset_monthly_costs_asset_id_cost_month_idx" ON "dashboard"."fact_asset_monthly_costs"("asset_id", "cost_month" DESC);

-- CreateIndex
CREATE INDEX "fact_asset_monthly_costs_cost_centre_id_cost_month_idx" ON "dashboard"."fact_asset_monthly_costs"("cost_centre_id", "cost_month" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "fact_asset_monthly_costs_asset_id_cost_month_key" ON "dashboard"."fact_asset_monthly_costs"("asset_id", "cost_month");

-- CreateIndex
CREATE INDEX "fact_asset_monthly_snapshots_asset_id_snapshot_month_idx" ON "dashboard"."fact_asset_monthly_snapshots"("asset_id", "snapshot_month" DESC);

-- CreateIndex
CREATE INDEX "fact_asset_monthly_snapshots_development_id_snapshot_month_idx" ON "dashboard"."fact_asset_monthly_snapshots"("development_id", "snapshot_month" DESC);

-- CreateIndex
CREATE INDEX "fact_asset_monthly_snapshots_cost_centre_id_snapshot_month_idx" ON "dashboard"."fact_asset_monthly_snapshots"("cost_centre_id", "snapshot_month" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "fact_asset_monthly_snapshots_asset_id_snapshot_month_key" ON "dashboard"."fact_asset_monthly_snapshots"("asset_id", "snapshot_month");

-- CreateIndex
CREATE INDEX "mart_rent_trends_asset_id_idx" ON "dashboard"."mart_rent_trends"("asset_id");

-- CreateIndex
CREATE INDEX "mart_rent_trends_direction_idx" ON "dashboard"."mart_rent_trends"("direction");

-- CreateIndex
CREATE UNIQUE INDEX "mart_rent_trends_asset_id_lease_id_key" ON "dashboard"."mart_rent_trends"("asset_id", "lease_id");

-- CreateIndex
CREATE INDEX "mart_vacancy_periods_asset_id_start_date_idx" ON "dashboard"."mart_vacancy_periods"("asset_id", "start_date" DESC);

-- CreateIndex
CREATE INDEX "mart_vacancy_periods_is_ongoing_idx" ON "dashboard"."mart_vacancy_periods"("is_ongoing");

-- CreateIndex
CREATE UNIQUE INDEX "mart_lease_expiry_lease_id_key" ON "dashboard"."mart_lease_expiry"("lease_id");

-- CreateIndex
CREATE INDEX "mart_lease_expiry_asset_id_idx" ON "dashboard"."mart_lease_expiry"("asset_id");

-- CreateIndex
CREATE INDEX "mart_lease_expiry_tenant_id_idx" ON "dashboard"."mart_lease_expiry"("tenant_id");

-- CreateIndex
CREATE INDEX "mart_lease_expiry_lease_end_idx" ON "dashboard"."mart_lease_expiry"("lease_end");

-- CreateIndex
CREATE INDEX "mart_lease_expiry_is_active_idx" ON "dashboard"."mart_lease_expiry"("is_active");

-- CreateIndex
CREATE INDEX "mart_asset_scores_sell_score_idx" ON "dashboard"."mart_asset_scores"("sell_score" DESC);

-- CreateIndex
CREATE INDEX "mart_asset_scores_sell_recommendation_idx" ON "dashboard"."mart_asset_scores"("sell_recommendation");

-- CreateIndex
CREATE INDEX "mart_asset_scores_income_stability_score_idx" ON "dashboard"."mart_asset_scores"("income_stability_score" DESC);

-- CreateIndex
CREATE INDEX "mart_asset_scores_income_stability_label_idx" ON "dashboard"."mart_asset_scores"("income_stability_label");

-- CreateIndex
CREATE INDEX "mart_amenity_impact_amenity_key_idx" ON "dashboard"."mart_amenity_impact"("amenity_key");

-- CreateIndex
CREATE UNIQUE INDEX "mart_amenity_impact_amenity_key_property_type_filter_asset__key" ON "dashboard"."mart_amenity_impact"("amenity_key", "property_type_filter", "asset_id");

-- CreateIndex
CREATE INDEX "mart_asset_tenant_history_asset_id_lease_start_idx" ON "dashboard"."mart_asset_tenant_history"("asset_id", "lease_start" DESC);

-- CreateIndex
CREATE INDEX "mart_asset_tenant_history_tenant_id_idx" ON "dashboard"."mart_asset_tenant_history"("tenant_id");

-- CreateIndex
CREATE INDEX "mart_asset_tenant_history_is_current_idx" ON "dashboard"."mart_asset_tenant_history"("is_current");

-- CreateIndex
CREATE UNIQUE INDEX "mart_asset_tenant_history_asset_id_lease_id_key" ON "dashboard"."mart_asset_tenant_history"("asset_id", "lease_id");

-- CreateIndex
CREATE INDEX "mart_asset_value_history_asset_id_appraisal_year_idx" ON "dashboard"."mart_asset_value_history"("asset_id", "appraisal_year" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "mart_asset_value_history_asset_id_appraisal_year_key" ON "dashboard"."mart_asset_value_history"("asset_id", "appraisal_year");

-- CreateIndex
CREATE INDEX "mart_total_return_total_return_pct_idx" ON "dashboard"."mart_total_return"("total_return_pct" DESC);

-- AddForeignKey
ALTER TABLE "dashboard"."fact_rent_billings" ADD CONSTRAINT "fact_rent_billings_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "dashboard"."dim_assets"("asset_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dashboard"."fact_rent_billings" ADD CONSTRAINT "fact_rent_billings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "dashboard"."dim_tenants"("tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dashboard"."fact_rent_billings" ADD CONSTRAINT "fact_rent_billings_date_id_fkey" FOREIGN KEY ("date_id") REFERENCES "dashboard"."dim_dates"("date_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dashboard"."fact_condo_payments" ADD CONSTRAINT "fact_condo_payments_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "dashboard"."dim_assets"("asset_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dashboard"."fact_condo_payments" ADD CONSTRAINT "fact_condo_payments_condo_id_fkey" FOREIGN KEY ("condo_id") REFERENCES "dashboard"."dim_condominiums"("condo_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dashboard"."fact_condo_payments" ADD CONSTRAINT "fact_condo_payments_date_id_fkey" FOREIGN KEY ("date_id") REFERENCES "dashboard"."dim_dates"("date_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dashboard"."fact_asset_monthly_costs" ADD CONSTRAINT "fact_asset_monthly_costs_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "dashboard"."dim_assets"("asset_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dashboard"."fact_asset_monthly_costs" ADD CONSTRAINT "fact_asset_monthly_costs_date_id_fkey" FOREIGN KEY ("date_id") REFERENCES "dashboard"."dim_dates"("date_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dashboard"."fact_asset_monthly_snapshots" ADD CONSTRAINT "fact_asset_monthly_snapshots_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "dashboard"."dim_assets"("asset_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dashboard"."fact_asset_monthly_snapshots" ADD CONSTRAINT "fact_asset_monthly_snapshots_date_id_fkey" FOREIGN KEY ("date_id") REFERENCES "dashboard"."dim_dates"("date_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dashboard"."mart_rent_trends" ADD CONSTRAINT "mart_rent_trends_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "dashboard"."dim_assets"("asset_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dashboard"."mart_vacancy_periods" ADD CONSTRAINT "mart_vacancy_periods_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "dashboard"."dim_assets"("asset_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dashboard"."mart_lease_expiry" ADD CONSTRAINT "mart_lease_expiry_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "dashboard"."dim_assets"("asset_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dashboard"."mart_lease_expiry" ADD CONSTRAINT "mart_lease_expiry_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "dashboard"."dim_tenants"("tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dashboard"."mart_asset_scores" ADD CONSTRAINT "mart_asset_scores_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "dashboard"."dim_assets"("asset_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dashboard"."mart_amenity_impact" ADD CONSTRAINT "mart_amenity_impact_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "dashboard"."dim_assets"("asset_id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dashboard"."mart_asset_tenant_history" ADD CONSTRAINT "mart_asset_tenant_history_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "dashboard"."dim_assets"("asset_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dashboard"."mart_asset_tenant_history" ADD CONSTRAINT "mart_asset_tenant_history_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "dashboard"."dim_tenants"("tenant_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dashboard"."mart_asset_value_history" ADD CONSTRAINT "mart_asset_value_history_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "dashboard"."dim_assets"("asset_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "dashboard"."mart_total_return" ADD CONSTRAINT "mart_total_return_asset_id_fkey" FOREIGN KEY ("asset_id") REFERENCES "dashboard"."dim_assets"("asset_id") ON DELETE RESTRICT ON UPDATE CASCADE;

