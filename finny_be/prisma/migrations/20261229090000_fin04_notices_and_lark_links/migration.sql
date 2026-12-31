-- FIN-04: notices sent through Lark, the Lark account of each user, and the one row that says
-- whether sending is paused. Everything here is added: the backend before this migration reads
-- none of it, and writes no session with the two new end reasons.

-- AlterEnum

ALTER TYPE "SessionEndReason" ADD VALUE 'LARK_LINK_CHANGED';
ALTER TYPE "SessionEndReason" ADD VALUE 'LARK_USER_CHANGED';

-- AlterTable
ALTER TABLE "sessions" ADD COLUMN     "larkOpenId" VARCHAR(100);

-- CreateTable
CREATE TABLE "notices" (
    "id" TEXT NOT NULL,
    "kind" VARCHAR(80) NOT NULL,
    "channel" VARCHAR(20) NOT NULL DEFAULT 'lark',
    "group" VARCHAR(20) NOT NULL,
    "recipientUserId" TEXT NOT NULL,
    "recipientName" TEXT NOT NULL,
    "sentByRole" VARCHAR(30),
    "companyId" TEXT,
    "companyKey" TEXT NOT NULL DEFAULT '',
    "eventKey" VARCHAR(100) NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "body" TEXT NOT NULL,
    "recordType" VARCHAR(50),
    "recordId" TEXT,
    "recordLabel" VARCHAR(255),
    "status" VARCHAR(20) NOT NULL DEFAULT 'WAITING',
    "reason" VARCHAR(40),
    "autoRetries" INTEGER NOT NULL DEFAULT 0,
    "firstSilentAt" TIMESTAMP(3),
    "sentAt" TIMESTAMP(3),
    "providerMessageId" VARCHAR(100),
    "readAt" TIMESTAMP(3),
    "larkAccount" VARCHAR(100),
    "sendKey" VARCHAR(50) NOT NULL,
    "sendKeyAccount" VARCHAR(100),
    "nextAttemptAt" TIMESTAMP(3),
    "deadlineAt" TIMESTAMP(3) NOT NULL,
    "heldSince" TIMESTAMP(3),
    "claimedUntil" TIMESTAMP(3),
    "sourceNoticeId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "notices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lark_links" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "openId" VARCHAR(100) NOT NULL,
    "unionId" VARCHAR(100) NOT NULL,
    "source" VARCHAR(20) NOT NULL,
    "canSignIn" BOOLEAN NOT NULL DEFAULT false,
    "displayName" VARCHAR(100) NOT NULL,
    "larkEmail" VARCHAR(255),
    "createdById" TEXT,
    "confirmedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "endReason" VARCHAR(30),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lark_links_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lark_send_state" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "pausedSince" TIMESTAMP(3),
    "pauseReason" VARCHAR(40),
    "consecutiveFailures" INTEGER NOT NULL DEFAULT 0,
    "lastProbeAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "lark_send_state_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notice_resend_batches" (
    "id" TEXT NOT NULL,
    "startedById" TEXT NOT NULL,
    "noticeIds" TEXT[],
    "sent" INTEGER NOT NULL DEFAULT 0,
    "failed" INTEGER NOT NULL DEFAULT 0,
    "waiting" INTEGER NOT NULL DEFAULT 0,
    "stopped" INTEGER NOT NULL DEFAULT 0,
    "locked" INTEGER NOT NULL DEFAULT 0,
    "skipped" INTEGER NOT NULL DEFAULT 0,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),

    CONSTRAINT "notice_resend_batches_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "notices_createdAt_id_idx" ON "notices"("createdAt" DESC, "id");

-- CreateIndex
CREATE INDEX "notices_recipientUserId_createdAt_idx" ON "notices"("recipientUserId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "notices_companyId_createdAt_idx" ON "notices"("companyId", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "notices_status_createdAt_idx" ON "notices"("status", "createdAt" DESC);

-- CreateIndex
CREATE INDEX "notices_sourceNoticeId_idx" ON "notices"("sourceNoticeId");

-- CreateIndex
CREATE UNIQUE INDEX "notices_eventKey_recipientUserId_companyKey_channel_group_key" ON "notices"("eventKey", "recipientUserId", "companyKey", "channel", "group");

-- CreateIndex
CREATE INDEX "lark_links_userId_idx" ON "lark_links"("userId");

-- CreateIndex
CREATE INDEX "lark_links_openId_idx" ON "lark_links"("openId");

-- AddForeignKey
ALTER TABLE "notices" ADD CONSTRAINT "notices_recipientUserId_fkey" FOREIGN KEY ("recipientUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notices" ADD CONSTRAINT "notices_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notices" ADD CONSTRAINT "notices_sourceNoticeId_fkey" FOREIGN KEY ("sourceNoticeId") REFERENCES "notices"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lark_links" ADD CONSTRAINT "lark_links_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- What a sender looks for: the notices still to send, oldest first.
CREATE INDEX "notices_due_idx" ON "notices"("nextAttemptAt", "createdAt")
  WHERE "status" IN ('WAITING', 'RETRYING');

-- The search box of "Thông báo đã gửi" finds a piece of text anywhere in these three, whatever
-- the case, among a million notices.
CREATE INDEX "notices_title_trgm_idx" ON "notices" USING GIN ("title" gin_trgm_ops);
CREATE INDEX "notices_body_trgm_idx" ON "notices" USING GIN ("body" gin_trgm_ops);
CREATE INDEX "notices_recordLabel_trgm_idx" ON "notices" USING GIN ("recordLabel" gin_trgm_ops);

-- One current link for a user, and one user for a Lark account: two requests that link the same
-- account at once cannot both pass. An ended link is history and counts for neither.
CREATE UNIQUE INDEX "lark_links_userId_current_key" ON "lark_links"("userId") WHERE "endedAt" IS NULL;
CREATE UNIQUE INDEX "lark_links_openId_current_key" ON "lark_links"("openId") WHERE "endedAt" IS NULL;

-- The row every sender reads and changes by conditional updates.
ALTER TABLE "lark_send_state" ADD CONSTRAINT "lark_send_state_single_row" CHECK ("id" = 1);
INSERT INTO "lark_send_state" ("id", "updatedAt") VALUES (1, CURRENT_TIMESTAMP);
