-- CreateEnum
CREATE TYPE "FeaturedType" AS ENUM ('AUTO', 'ISSUE', 'ARTICLE');

-- CreateTable
CREATE TABLE "SiteSettings" (
    "id" TEXT NOT NULL DEFAULT 'site',
    "featuredType" "FeaturedType" NOT NULL DEFAULT 'AUTO',
    "featuredIssueId" TEXT,
    "featuredArticleId" TEXT,
    "featuredLabel" TEXT,
    "countdownTitle" TEXT,
    "countdownText" TEXT,
    "countdownAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SiteSettings_pkey" PRIMARY KEY ("id")
);
