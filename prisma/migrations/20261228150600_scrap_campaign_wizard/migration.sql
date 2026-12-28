/*
  Warnings:

  - You are about to drop the column `autonomousDailyLimit` on the `campaign` table. All the data in the column will be lost.
  - You are about to drop the column `autonomousSendEnabled` on the `campaign` table. All the data in the column will be lost.
  - You are about to drop the column `autonomousSendEnabledAt` on the `campaign` table. All the data in the column will be lost.
  - You are about to drop the column `lastAutonomousSendAt` on the `campaign` table. All the data in the column will be lost.
  - You are about to drop the `campaign_template` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "campaign_template" DROP CONSTRAINT "campaign_template_organizationId_fkey";

-- AlterTable
ALTER TABLE "campaign" DROP COLUMN "autonomousDailyLimit",
DROP COLUMN "autonomousSendEnabled",
DROP COLUMN "autonomousSendEnabledAt",
DROP COLUMN "lastAutonomousSendAt";

-- DropTable
DROP TABLE "campaign_template";

-- DropEnum
DROP TYPE "CampaignTemplateCategory";
