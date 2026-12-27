/*
  Warnings:

  - Added the required column `type` to the `SubscriptionPlan` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "SubscriptionPlan" ADD COLUMN     "type" "SubscriptionType" NOT NULL;
