-- AlterTable
ALTER TABLE "uploaded_files" ADD COLUMN     "chat_id" UUID;

-- CreateIndex
CREATE INDEX "uploaded_files_chat_id_idx" ON "uploaded_files"("chat_id");

-- AddForeignKey
ALTER TABLE "uploaded_files" ADD CONSTRAINT "uploaded_files_chat_id_fkey" FOREIGN KEY ("chat_id") REFERENCES "GroupChat"("id") ON DELETE CASCADE ON UPDATE CASCADE;
