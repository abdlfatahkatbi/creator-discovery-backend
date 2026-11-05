-- Account lockout was replaced by rate limiting, so its tokens are dead weight.
DELETE FROM "ActionToken" WHERE "purpose" = 'ACCOUNT_UNLOCK';

-- AlterEnum
BEGIN;
CREATE TYPE "ActionTokenPurpose_new" AS ENUM ('EMAIL_VERIFICATION', 'PASSWORD_RESET');
ALTER TABLE "ActionToken" ALTER COLUMN "purpose" TYPE "ActionTokenPurpose_new" USING ("purpose"::text::"ActionTokenPurpose_new");
ALTER TYPE "ActionTokenPurpose" RENAME TO "ActionTokenPurpose_old";
ALTER TYPE "ActionTokenPurpose_new" RENAME TO "ActionTokenPurpose";
DROP TYPE "public"."ActionTokenPurpose_old";
COMMIT;

-- CreateEnum
CREATE TYPE "Platform" AS ENUM ('FACEBOOK', 'INSTAGRAM', 'TIKTOK', 'YOUTUBE');

-- DropForeignKey
ALTER TABLE "CreatorCategory" DROP CONSTRAINT "CreatorCategory_categoryId_fkey";

-- DropForeignKey
ALTER TABLE "CreatorCategory" DROP CONSTRAINT "CreatorCategory_creatorProfileId_fkey";

-- DropForeignKey
ALTER TABLE "CreatorSocialAccount" DROP CONSTRAINT "CreatorSocialAccount_platformId_fkey";

-- DropForeignKey
ALTER TABLE "CreatorSubCategory" DROP CONSTRAINT "CreatorSubCategory_creatorProfileId_fkey";

-- DropForeignKey
ALTER TABLE "CreatorSubCategory" DROP CONSTRAINT "CreatorSubCategory_subCategoryId_fkey";

-- DropForeignKey
ALTER TABLE "SubCategory" DROP CONSTRAINT "SubCategory_categoryId_fkey";

-- DropIndex
DROP INDEX "CreatorSocialAccount_creatorProfileId_platformId_key";

-- AlterTable
ALTER TABLE "CreatorProfile" ADD COLUMN     "categories" "Category"[];

-- AlterTable
ALTER TABLE "CreatorSocialAccount" DROP COLUMN "platformId",
ADD COLUMN     "platform" "Platform" NOT NULL;

-- AlterTable
ALTER TABLE "User" DROP COLUMN "failedLoginAttempts",
DROP COLUMN "lockedUntil";

-- DropTable
DROP TABLE "CategoryOption";

-- DropTable
DROP TABLE "CreatorCategory";

-- DropTable
DROP TABLE "CreatorSubCategory";

-- DropTable
DROP TABLE "PlatformOption";

-- DropTable
DROP TABLE "SubCategory";

-- CreateIndex
CREATE UNIQUE INDEX "CreatorSocialAccount_creatorProfileId_platform_key" ON "CreatorSocialAccount"("creatorProfileId", "platform");
