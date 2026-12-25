-- Lô 1: thông tin sản phẩm cho Link/Order, lần xem đơn gần nhất của người dùng
-- và lịch sử các lần đồng bộ đơn hàng cấp hệ thống.
-- Tất cả cột mới đều nullable nên không làm mất hay thay đổi dữ liệu cũ.

-- CreateEnum
CREATE TYPE "SyncTrigger" AS ENUM ('CRON', 'ADMIN', 'USER');

-- CreateEnum
CREATE TYPE "SyncRunStatus" AS ENUM ('SUCCESS', 'FAILED');

-- AlterTable
ALTER TABLE "User" ADD COLUMN "lastViewedOrdersAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Link" ADD COLUMN "productName" TEXT,
ADD COLUMN "productImage" TEXT,
ADD COLUMN "shopName" TEXT,
ADD COLUMN "category" TEXT,
ADD COLUMN "estimatedCashbackRate" DOUBLE PRECISION,
ADD COLUMN "estimatedCashbackAmount" INTEGER;

-- AlterTable
ALTER TABLE "Order" ADD COLUMN "productName" TEXT,
ADD COLUMN "productImage" TEXT,
ADD COLUMN "shopName" TEXT,
ADD COLUMN "category" TEXT,
ADD COLUMN "estimatedCashbackRate" DOUBLE PRECISION,
ADD COLUMN "estimatedCashbackAmount" INTEGER;

-- CreateTable
CREATE TABLE "SyncRun" (
    "id" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "triggeredBy" "SyncTrigger" NOT NULL,
    "status" "SyncRunStatus" NOT NULL,
    "imported" INTEGER NOT NULL DEFAULT 0,
    "updated" INTEGER NOT NULL DEFAULT 0,
    "skipped" INTEGER NOT NULL DEFAULT 0,
    "flagged" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SyncRun_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SyncRun_status_finishedAt_idx" ON "SyncRun"("status", "finishedAt");

-- CreateIndex
CREATE INDEX "SyncRun_finishedAt_idx" ON "SyncRun"("finishedAt");
