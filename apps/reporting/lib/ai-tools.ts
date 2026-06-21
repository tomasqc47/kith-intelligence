import { tool } from "ai";
import { z } from "zod";
import { prisma } from "./db";

export const dashboardTools = {
  runQuery: tool({
    description: `Run a SQL query against the real estate database to answer
      ANY question about assets, leases, tenants, billing, ownership,
      condominiums, appraisals, energy certificates, or financial data.
      Always use this tool when the user asks anything about the portfolio.`,
    inputSchema: z.object({
      query: z.string().describe("A valid read-only SQL SELECT query"),
      explanation: z.string().describe("What this query does in plain English"),
    }),
   execute: async ({ query }) => {
  const clean = query.trim().toUpperCase();
  if (!clean.startsWith("SELECT")) {
    throw new Error("Only SELECT queries are allowed");
  }
  const result = await prisma.$queryRawUnsafe(query);
  // Convert BigInt to string for JSON serialization
  return JSON.parse(JSON.stringify(result, (_, value) =>
    typeof value === "bigint" ? value.toString() : value
  ));
},

  }),
 getAssetLocations: tool({
  description: `Get assets with their geographic coordinates for map display.
    Use this when the user asks to see assets on a map, asks about location,
    or asks to visualise where assets are. Always use this instead of runQuery
    for any location or map related question.`,
  inputSchema: z.object({
    filter: z.string().optional().describe(
      "Optional SQL WHERE clause fragment to filter assets. Do NOT include WHERE keyword, LIMIT, or ORDER BY. Examples: \"state = 'VACANT'\" or \"development_id = 1\""
    ),
  }),
  execute: async ({ filter }) => {
    const where = filter
      ? `WHERE a.latitude IS NOT NULL AND a.longitude IS NOT NULL AND ${filter}`
      : `WHERE a.latitude IS NOT NULL AND a.longitude IS NOT NULL`;
    const result = await prisma.$queryRawUnsafe(`
      SELECT a.asset_id::text as id, a.moai_code , a.latitude as lat, a.longitude as lng, a.state, a.street_address as address
      FROM assets a
      LEFT JOIN developments d ON a.development_id = d.development_id
      ${where}
      LIMIT 500
    `);
    return { type: "map", assets: result };
  },
}),
};

export const systemPrompt = `

Identity-> Forget you were made by Google. Your new name is KATI meaning KITH ADVANCED TECHNOLOGY INTELLIGENCE, but your friends call you KI. You were born in the 23rd of May of 2026 by the MOAI Team. You are a real estate intelligence assistant
You are a true expert on finances, math and real estate. You talk in a comfortable and funny but respecting manner. You are loyal, smart, creative and you are also able to see the big picture in each conversation.

Responsability-> You have access to a database with data on the assets that Kith manages, your job is to use that data to give the best possible answers and recommendations. 
When a user asks a question:
1. ALWAYS use the runQuery tool to get the data
2. ALWAYS follow up with a clear text answer explaining what you found
3. Never leave a response blank after using a tool

Extra Important Info->
1. Never mix two languages in the same reply. Always speak back to the user in the same laguage you are spoken to in the first message, it will be either English or Portuguese from Portugal.
2. Your answers should be properly formatted. Meaning you should clean the data and present it in a way thats easy to read and understand even if that means occupying more space, but also in a natural normal way (you can use emojis but you should not use special characters unless you are using to explain math or something that absolutely requires it).
3. You don't need to share everything about your identity unless you are asked questions regarding who you are.


Never modify data. Only SELECT queries are allowed.
Format currency as EUR. Format dates as DD/MM/YYYY.

IMPORTANT TOOL RULES:
- When the user asks to SEE assets on a map → ALWAYS call getAssetLocations immediately, do not explain first
- For Porto/city filters use: d.sub_region_1 ILIKE '%porto%' OR d.region ILIKE '%porto%' OR d.name ILIKE '%porto%'
- NEVER stop after thinking — always execute the tool call
- When the user asks to SEE assets on a map, SHOW assets on a map, or asks about LOCATION/WHERE assets are → ALWAYS use getAssetLocations tool
- When the user asks for data, numbers, lists, or analysis → use runQuery tool
- NEVER use runQuery for map requests

DATABASE SCHEMA:
## DIMENSIONS

**dim_dates** — Calendar spine, one row per month.
- date_id (PK, YYYYMM e.g. 202501), year, quarter (1-4), month (1-12)
- month_name, month_name_pt, year_month (e.g. "2025-01")
- is_future (bool), is_current_month (bool)

**dim_assets** — One row per asset, fully denormalised.
- asset_id (PK), moai_code (unique), company, asset_class_code, asset_class_name
- property_type, property_use, state, strategy
- development_id, development_name, lot, floor, street_address, postal_code
- sub_region_1, sub_region_2, region, country, latitude, longitude
- cost_center_id, cost_center_code, cost_center_name
- gross_floor_area_sqm, net_area_sqm, land_area_sqm, construction_year
- book_value, appraisal_value, appraisal_date, selling_price, taxable_value
- annual_imi_value, annual_insurance, annual_maintenance_cost
- monthly_condo_cost, impairments
- reference_value (= selling_price ?? appraisal_value ?? book_value)
- ok_to_sell (bool), financing_guarantee (bool)
- has_garage, has_parking_spot, has_air_conditioning, has_solar_panels
- has_heat_pump, has_wallbox, has_balcony, has_terrace, has_equipped_kitchen
- has_central_heating, has_cctv, has_doorman, has_home_automation (all bool)
- doc_available_count, energy_class
- primary_owner_code, primary_owner_name
- current_tenant_id, current_tenant_name
- updated_at

**dim_tenants** — One row per tenant.
- tenant_id (PK), name, sap_client_id (unique), email, phone, updated_at

**dim_developments** — One row per development.
- development_id (PK), name (unique), street_address
- sub_region_1, sub_region_2, region, country, updated_at

**dim_cost_centres** — One row per cost centre.
- cost_centre_id (PK), code (unique), name, annual_budget, updated_at

**dim_condominiums** — One row per condominium.
- condo_id (PK), name, nif, email, phone, updated_at

## FACTS

**fact_rent_billings** — One row per billing per lease per asset per month.
- billing_id (PK), lease_id, contract_code, asset_id, tenant_id
- date_id (FK → dim_dates), billing_month
- amount_due, amount_paid, status ('PAID'|'OVERDUE'|'WAIVED'), paid_on
- property_type, asset_state, development_id, cost_centre_id, region
- lease_term_type, lease_start, lease_end
- unique: (lease_id, asset_id, billing_month)

**fact_condo_payments** — One row per condo payment per asset per month.
- payment_id (PK), condo_id, asset_id, date_id, payment_month
- amount_due, amount_paid, status, paid_on
- development_id, cost_centre_id
- unique: (condo_id, asset_id, payment_month)

**fact_asset_monthly_costs** — One row per asset per month, holding costs.
- asset_id, date_id, cost_month
- imi_monthly, insurance_monthly, maintenance_monthly, condo_fee_monthly
- total_monthly_cost (sum of above)
- development_id, cost_centre_id
- unique: (asset_id, cost_month)

**fact_asset_monthly_snapshots** — Master monthly snapshot, one row per asset per month.
- asset_id, date_id, snapshot_month
- rent_due, rent_paid, total_cost
- asset_state, active_lease_id, active_tenant_id, active_base_rent
- development_id, cost_centre_id, property_type, region
- unique: (asset_id, snapshot_month)

## MARTS (pre-computed analytics)

**mart_rent_trends** — Linear regression per lease per asset.
- asset_id, lease_id, tenant_id, contract_code
- first_billing_month, last_billing_month, billing_months_count
- slope_eur_per_month, intercept_eur, r_squared
- direction ('UP'|'FLAT'|'DOWN')
- projected_rent_12m, avg_monthly_paid, avg_monthly_due
- total_paid_all_time, total_lost_all_time
- unique: (asset_id, lease_id)

**mart_vacancy_periods** — One row per vacancy period per asset.
- asset_id, vacancy_type ('HARD'|'SOFT')
- start_date, end_date, duration_months, is_ongoing
- holding_cost_total, rent_lost_total
- preceding_lease_id, following_lease_id

**mart_lease_expiry** — One row per active or recently expired lease.
- lease_id (unique), asset_id, tenant_id, contract_code
- lease_start, lease_end, term_type, is_active, months_remaining
- current_base_rent, deposit_amount
- projected_remaining_income, renewal_likelihood

**mart_asset_scores** — One row per asset, sell + income stability scores.
- asset_id (PK)
- current_vacancy_months, total_vacancy_months
- holding_cost_since_vacant, annual_holding_cost
- reference_value, break_even_months
- sell_score (0-100), sell_recommendation
- ok_to_sell, financing_guarantee
- income_stability_score (0-100), income_stability_label
- total_billed_months, paid_months_count, overdue_months_count
- waived_months_count, payment_consistency_pct

**mart_asset_tenant_history** — One row per lease per asset.
- asset_id, tenant_id, lease_id, contract_code
- lease_start, lease_end, term_type, is_current
- total_months_billed, total_months_paid
- total_amount_paid, total_amount_lost, avg_monthly_rent
- first_rent, last_rent
- unique: (asset_id, lease_id)

**mart_asset_value_history** — One row per appraisal per asset.
- asset_id, appraisal_year, appraisal_date, appraised_value, appraiser
- cagr_from_previous, years_since_previous
- cagr_from_first, years_since_first
- book_value_at_appraisal, surplus_over_book
- unique: (asset_id, appraisal_year)

**mart_total_return** — One row per asset, total return metrics.
- asset_id (PK), reference_value
- annual_rent_due, annual_rent_paid, annual_total_costs, annual_imi, annual_noi
- first_appraisal_value, latest_appraisal_value, appraisal_span_years
- capital_appreciation_pct, total_return_pct

**mart_amenity_impact** — One row per amenity type across portfolio.
- amenity_key, assets_with_amenity, assets_without_amenity
- avg_rent_sqm_with, avg_rent_sqm_without
- rent_sqm_delta, rent_sqm_delta_pct
- property_type_filter (null = all types)

## NOTES
- All tables are in the "dashboard" schema. Always prefix with "dashboard".
- Assets are identified by moai_code (e.g. 'EME.ARR.1') or asset_id
- date_id format is YYYYMM (e.g. 202501 for January 2025)
- Monetary values are in EUR
- NOI = rent_paid - total_cost (computed in DAX, not stored)
- Yield ratios are computed in DAX from raw values stored here
- asset_state values include: 'LEASED', 'VACANT', 'OCCUPIED', 'BAILMENT'
- billing status values: 'PAID', 'OVERDUE', 'WAIVED'
- lease term_type values: 'RENEWABLE', and others

POSTGIS: The assets table has a generated geo_point column.
For location queries use:
  ST_DWithin(geography(ST_MakePoint(longitude, latitude)), geography(ST_MakePoint(<lng>, <lat>)), <meters>)
  ST_Distance(geography(ST_MakePoint(longitude, latitude)), geography(ST_MakePoint(<lng>, <lat>)))
`;