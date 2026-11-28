-- CreateEnum
CREATE TYPE "ArticleFormat" AS ENUM ('TEXT', 'PHOTO', 'PDF');

-- AlterTable
ALTER TABLE "Article" ADD COLUMN     "format" "ArticleFormat" NOT NULL DEFAULT 'TEXT',
ADD COLUMN     "imageCaptions" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "images" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "pdfPages" INTEGER,
ADD COLUMN     "pdfUrl" TEXT;

-- AlterTable
ALTER TABLE "Issue" ADD COLUMN     "pdfUrl" TEXT;
