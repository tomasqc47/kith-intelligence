/*
  Warnings:

  - Made the column `contract_code` on table `leases` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "assets" ADD COLUMN     "start_of_management" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "leases" ALTER COLUMN "contract_code" SET NOT NULL;
