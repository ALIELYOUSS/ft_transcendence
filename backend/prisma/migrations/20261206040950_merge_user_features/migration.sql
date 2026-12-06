/*
  Warnings:

  - You are about to drop the column `language` on the `User` table. All the data in the column will be lost.
  - You are about to drop the column `messageNotifications` on the `UserSettings` table. All the data in the column will be lost.
  - You are about to drop the column `slotNotifications` on the `UserSettings` table. All the data in the column will be lost.

*/
-- AlterEnum
ALTER TYPE "FriendStatus" ADD VALUE 'BLOCKED';

-- AlterTable
ALTER TABLE "Message" ALTER COLUMN "content" DROP NOT NULL;

-- AlterTable
ALTER TABLE "Post" ADD COLUMN     "tags" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- AlterTable
ALTER TABLE "User" DROP COLUMN "language";

ALTER TABLE "UserSettings"
RENAME COLUMN "messageNotifications" TO "message_notifications";

ALTER TABLE "UserSettings"
RENAME COLUMN "slotNotifications" TO "slot_notifications";

-- AlterTable
ALTER TABLE "uploaded_files" ADD COLUMN     "message_id" UUID;

-- CreateIndex
CREATE INDEX "uploaded_files_message_id_idx" ON "uploaded_files"("message_id");

-- AddForeignKey
ALTER TABLE "uploaded_files" ADD CONSTRAINT "uploaded_files_message_id_fkey" FOREIGN KEY ("message_id") REFERENCES "Message"("id") ON DELETE SET NULL ON UPDATE CASCADE;
