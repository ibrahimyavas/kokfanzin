ALTER TABLE "Article"
  ADD COLUMN "isIssuePdf" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "publishWithIssue" BOOLEAN NOT NULL DEFAULT false;

CREATE UNIQUE INDEX "Article_issue_full_pdf_key"
  ON "Article" ("issueId") WHERE "isIssuePdf";

-- A previously uploaded issue PDF keeps its URL and receives an archive entry.
-- The original record has no author credits. Editors can add them in Sayılar.
INSERT INTO "Article" (
  "id", "title", "slug", "format", "pdfUrl", "coverImage", "status", "publishedAt",
  "searchText", "issueId", "isIssuePdf", "publishWithIssue", "updatedAt"
)
SELECT
  'issue-pdf-' || i."id",
  'Kök Sayı ' || i."number" || ' — ' || i."title",
  'tam-sayi-pdf-' || i."id",
  'PDF',
  i."pdfUrl",
  i."coverImage",
  i."status",
  CASE WHEN i."status" = 'PUBLISHED' THEN COALESCE(i."publishedAt", i."createdAt") END,
  translate(lower('Kök Sayı ' || i."number" || ' ' || i."title"), 'çğıöşü', 'cgiosu'),
  i."id",
  true,
  true,
  CURRENT_TIMESTAMP
FROM "Issue" i
WHERE NULLIF(trim(i."pdfUrl"), '') IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "Article" a
    WHERE a."issueId" = i."id" AND a."format" = 'PDF' AND a."pdfUrl" = i."pdfUrl"
  );

WITH existing AS (
  SELECT DISTINCT ON (i."id") a."id", i."status", i."publishedAt", i."createdAt"
  FROM "Issue" i
  JOIN "Article" a ON a."issueId" = i."id" AND a."pdfUrl" = i."pdfUrl" AND a."format" = 'PDF'
  WHERE NULLIF(trim(i."pdfUrl"), '') IS NOT NULL
  ORDER BY i."id", a."isIssuePdf" DESC, a."createdAt", a."id"
)
UPDATE "Article" a
SET "isIssuePdf" = true, "publishWithIssue" = true,
    "status" = existing."status",
    "publishedAt" = CASE WHEN existing."status" = 'PUBLISHED'
      THEN COALESCE(existing."publishedAt", existing."createdAt") END
FROM existing
WHERE a."id" = existing."id";
