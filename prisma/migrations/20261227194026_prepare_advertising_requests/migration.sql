/*
  Warnings:

  - You are about to drop the column `budget` on the `AdvertisingRequest` table. All the data in the column will be lost.
  - The `targetAudience` column on the `AdvertisingRequest` table would be dropped and recreated. This will lead to data loss if there is data in the column.
  - Added the required column `address` to the `AdvertiserProfile` table without a default value. This is not possible if the table is not empty.
  - Added the required column `budgetAmount` to the `AdvertisingRequest` table without a default value. This is not possible if the table is not empty.
  - Added the required column `budgetCurrency` to the `AdvertisingRequest` table without a default value. This is not possible if the table is not empty.

*/
-- AlterEnum
ALTER TYPE "Currency" ADD VALUE 'SYP';

-- AlterTable
ALTER TABLE "AdvertiserProfile" ADD COLUMN     "address" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "AdvertisingRequest" DROP COLUMN "budget",
ADD COLUMN     "budgetAmount" DECIMAL(14,2) NOT NULL,
ADD COLUMN     "budgetCurrency" "Currency" NOT NULL,
DROP COLUMN "targetAudience",
ADD COLUMN     "targetAudience" TEXT[];
