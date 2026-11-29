-- Keep the PDF article, its URL, byline, and publication state. Place it after
-- the issue's existing articles so the previous contents order stays intact.
UPDATE "Article" AS pdf
SET "isIssuePdf" = false,
    "position" = LEAST(
      COALESCE((
        SELECT MAX(a."position")::bigint
        FROM "Article" AS a
        WHERE a."issueId" = pdf."issueId" AND NOT a."isIssuePdf"
      ), -1) + 1,
      2147483647
    )::integer
WHERE pdf."isIssuePdf";
