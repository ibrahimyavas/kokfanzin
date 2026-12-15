CREATE TABLE "SubscriptionRequest" (
    "email" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "source" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "SubscriptionRequest_pkey" PRIMARY KEY ("email")
);

CREATE UNIQUE INDEX "SubscriptionRequest_tokenHash_key" ON "SubscriptionRequest"("tokenHash");
CREATE INDEX "SubscriptionRequest_expiresAt_idx" ON "SubscriptionRequest"("expiresAt");
