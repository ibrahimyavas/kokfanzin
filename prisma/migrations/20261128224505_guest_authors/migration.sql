-- AlterTable
ALTER TABLE "Author" ADD COLUMN     "guest" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Submission" ADD COLUMN     "articleId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Submission_articleId_key" ON "Submission"("articleId");

-- AddForeignKey
ALTER TABLE "Submission" ADD CONSTRAINT "Submission_articleId_fkey" FOREIGN KEY ("articleId") REFERENCES "Article"("id") ON DELETE SET NULL ON UPDATE CASCADE;

