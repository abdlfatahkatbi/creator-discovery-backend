/*
  Warnings:

  - The values [GAMING] on the enum `Category` will be removed. If these variants are still used in the database, this will fail.

*/
-- AlterEnum
BEGIN;
CREATE TYPE "Category_new" AS ENUM ('HOME_FURNITURE', 'BEAUTY', 'HEALTH_WELLNESS', 'TECHNOLOGY', 'INTERIOR_DESIGN', 'REAL_ESTATE', 'ART_DESIGN', 'AUTOMOTIVE', 'FASHION', 'FITNESS', 'ENTERTAINMENT', 'TRAVEL', 'FOOD_COOKING', 'CONSTRUCTION', 'KIDS_PARENTING', 'EDUCATION', 'LIFESTYLE', 'SOCIETY', 'SPORT', 'BUSINESS_FINANCE');
ALTER TABLE "CategoryOption" ALTER COLUMN "name" TYPE "Category_new" USING ("name"::text::"Category_new");
ALTER TYPE "Category" RENAME TO "Category_old";
ALTER TYPE "Category_new" RENAME TO "Category";
DROP TYPE "public"."Category_old";
COMMIT;

-- CreateTable
CREATE TABLE "SubCategory" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "categoryId" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SubCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CreatorSubCategory" (
    "id" TEXT NOT NULL,
    "creatorProfileId" TEXT NOT NULL,
    "subCategoryId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CreatorSubCategory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SubCategory_name_key" ON "SubCategory"("name");

-- CreateIndex
CREATE UNIQUE INDEX "CreatorSubCategory_creatorProfileId_subCategoryId_key" ON "CreatorSubCategory"("creatorProfileId", "subCategoryId");

-- AddForeignKey
ALTER TABLE "SubCategory" ADD CONSTRAINT "SubCategory_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "CategoryOption"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CreatorSubCategory" ADD CONSTRAINT "CreatorSubCategory_creatorProfileId_fkey" FOREIGN KEY ("creatorProfileId") REFERENCES "CreatorProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CreatorSubCategory" ADD CONSTRAINT "CreatorSubCategory_subCategoryId_fkey" FOREIGN KEY ("subCategoryId") REFERENCES "SubCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
