/*
  Warnings:

  - You are about to drop the `HiddenPost` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `PostReport` table. If the table is not empty, all the data it contains will be lost.
  - You are about to drop the `SavedPost` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "HiddenPost" DROP CONSTRAINT "HiddenPost_postId_fkey";

-- DropForeignKey
ALTER TABLE "HiddenPost" DROP CONSTRAINT "HiddenPost_userId_fkey";

-- DropForeignKey
ALTER TABLE "PostReport" DROP CONSTRAINT "PostReport_postId_fkey";

-- DropForeignKey
ALTER TABLE "PostReport" DROP CONSTRAINT "PostReport_userId_fkey";

-- DropForeignKey
ALTER TABLE "SavedPost" DROP CONSTRAINT "SavedPost_postId_fkey";

-- DropForeignKey
ALTER TABLE "SavedPost" DROP CONSTRAINT "SavedPost_userId_fkey";

-- DropTable
DROP TABLE "HiddenPost";

-- DropTable
DROP TABLE "PostReport";

-- DropTable
DROP TABLE "SavedPost";

-- DropEnum
DROP TYPE "ReportStatus";
