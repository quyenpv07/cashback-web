import "server-only";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import type { Platform, SyncTrigger } from "@/generated/prisma/enums";
import { getAffiliateProvider } from "./affiliate";
import type { AffiliateOrder, AffiliateProvider } from "./affiliate/types";
import { recordAudit } from "./audit";
import {
  validateAffiliateOrderForImport,
  type FraudAlertDraft,
} from "./fraud-rules";
import { errorMessage, logger } from "./logger";
import {
  createNotification,
  orderImportedNotification,
} from "./notifications";
import { advanceOrderStatus } from "./order-state";
import { getDb } from "./prisma";

// Đồng bộ đơn hàng cấp hệ thống: gọi nhà cung cấp affiliate MỘT lần, đối chiếu
// subId với Link của TẤT CẢ người dùng, rồi nhập/cập nhật đơn trong một transaction.
// Mỗi lần chạy ghi một bản ghi SyncRun và một dòng AuditLog để theo dõi.

export type SystemSyncOptions = {
  triggeredBy: SyncTrigger;
  actorId?: string | null;
  provider?: AffiliateProvider;
  db?: PrismaClient;
  now?: () => Date;
};

export type SystemSyncSuccess = {
  ok: true;
  runId: string | null;
  provider: string;
  imported: number;
  updated: number;
  skipped: number;
  flagged: number;
  total: number;
  startedAt: Date;
  finishedAt: Date;
};

export type SystemSyncFailure = {
  ok: false;
  error: string;
  runId: string | null;
};

export type SystemSyncResult = SystemSyncSuccess | SystemSyncFailure;

type LinkRow = {
  id: string;
  userId: string;
  platform: Platform;
  productName: string | null;
  productImage: string | null;
  shopName: string | null;
  category: string | null;
  estimatedCashbackRate: number | null;
  estimatedCashbackAmount: number | null;
};

type SyncRow = {
  providerOrderId: string;
  userId: string;
  linkId: string;
  platform: AffiliateOrder["platform"];
  orderAmount: number;
  commissionAmount: number;
  cashbackAmount: number;
  createdAt: Date;
  targetStatus: AffiliateOrder["status"];
  productName: string | null;
  productImage: string | null;
  shopName: string | null;
  category: string | null;
  estimatedCashbackRate: number | null;
  estimatedCashbackAmount: number | null;
};

type ExistingOrder = {
  id: string;
  providerOrderId: string;
  userId: string;
  status: AffiliateOrder["status"];
  cashbackAmount: number;
  productName: string | null;
  productImage: string | null;
  shopName: string | null;
  category: string | null;
  estimatedCashbackRate: number | null;
  estimatedCashbackAmount: number | null;
};

function pickText(primary: string | null | undefined, fallback: string | null) {
  if (typeof primary === "string" && primary.trim()) return primary.trim();
  return fallback;
}

function pickNumber(
  primary: number | null | undefined,
  fallback: number | null,
) {
  return typeof primary === "number" && Number.isFinite(primary)
    ? primary
    : fallback;
}

function backfillData(
  current: ExistingOrder,
  row: SyncRow,
): Prisma.OrderUpdateInput | null {
  const data: Prisma.OrderUpdateInput = {};
  let hasChange = false;

  if (current.productName === null && row.productName !== null) {
    data.productName = row.productName;
    hasChange = true;
  }
  if (current.productImage === null && row.productImage !== null) {
    data.productImage = row.productImage;
    hasChange = true;
  }
  if (current.shopName === null && row.shopName !== null) {
    data.shopName = row.shopName;
    hasChange = true;
  }
  if (current.category === null && row.category !== null) {
    data.category = row.category;
    hasChange = true;
  }
  if (
    current.estimatedCashbackRate === null &&
    row.estimatedCashbackRate !== null
  ) {
    data.estimatedCashbackRate = row.estimatedCashbackRate;
    hasChange = true;
  }
  if (
    current.estimatedCashbackAmount === null &&
    row.estimatedCashbackAmount !== null
  ) {
    data.estimatedCashbackAmount = row.estimatedCashbackAmount;
    hasChange = true;
  }

  return hasChange ? data : null;
}

async function recordFailure(
  db: PrismaClient,
  input: {
    provider: string;
    triggeredBy: SyncTrigger;
    actorId?: string | null;
    startedAt: Date;
    finishedAt: Date;
    error: string;
  },
): Promise<string | null> {
  let runId: string | null = null;
  try {
    const run = await db.syncRun.create({
      data: {
        provider: input.provider,
        triggeredBy: input.triggeredBy,
        status: "FAILED",
        imported: 0,
        updated: 0,
        skipped: 0,
        flagged: 0,
        error: input.error,
        startedAt: input.startedAt,
        finishedAt: input.finishedAt,
      },
      select: { id: true },
    });
    runId = run.id;
  } catch (error) {
    logger.error("sync_run_write_failed", { error: errorMessage(error) });
  }

  try {
    await recordAudit(
      {
        actorId: input.actorId ?? null,
        action: "ORDERS_SYNC_FAILED",
        targetType: runId ? "SyncRun" : undefined,
        targetId: runId ?? undefined,
        metadata: {
          provider: input.provider,
          triggeredBy: input.triggeredBy,
          error: input.error,
        },
      },
      db,
    );
  } catch (error) {
    logger.error("audit_log_failed", {
      action: "ORDERS_SYNC_FAILED",
      error: errorMessage(error),
    });
  }

  return runId;
}

export async function syncSystemOrders(
  options: SystemSyncOptions,
): Promise<SystemSyncResult> {
  const db = options.db ?? getDb();
  const provider = options.provider ?? getAffiliateProvider();
  const now = options.now ?? (() => new Date());
  const startedAt = now();

  const fail = async (detail: string): Promise<SystemSyncFailure> => {
    const finishedAt = now();
    const runId = await recordFailure(db, {
      provider: provider.name,
      triggeredBy: options.triggeredBy,
      actorId: options.actorId,
      startedAt,
      finishedAt,
      error: detail,
    });
    logger.warn("orders_sync_failed", {
      provider: provider.name,
      triggeredBy: options.triggeredBy,
      actorId: options.actorId ?? null,
      error: detail,
    });
    return {
      ok: false,
      error: "Không lấy được đơn hàng từ nhà cung cấp. Vui lòng thử lại.",
      runId,
    };
  };

  let providerOrders: AffiliateOrder[];
  try {
    providerOrders = await provider.getOrders();
  } catch (error) {
    return fail(errorMessage(error));
  }

  const subIds = [...new Set(providerOrders.map((order) => order.subId))];
  const links: LinkRow[] = subIds.length
    ? await db.link.findMany({
        where: { id: { in: subIds } },
        select: {
          id: true,
          userId: true,
          platform: true,
          productName: true,
          productImage: true,
          shopName: true,
          category: true,
          estimatedCashbackRate: true,
          estimatedCashbackAmount: true,
        },
      })
    : [];
  const linkById = new Map(links.map((link) => [link.id, link]));

  const rows: SyncRow[] = [];
  const suspicious: { userId: string; alert: FraudAlertDraft }[] = [];
  for (const order of providerOrders) {
    const link = linkById.get(order.subId);
    if (!link || link.platform !== order.platform) continue;

    const check = validateAffiliateOrderForImport(order);
    if (!check.allowed) {
      if (check.alert) {
        suspicious.push({ userId: link.userId, alert: check.alert });
      }
      continue;
    }

    rows.push({
      providerOrderId: order.providerOrderId,
      userId: link.userId,
      linkId: link.id,
      platform: order.platform,
      orderAmount: order.orderAmount,
      commissionAmount: order.commissionAmount,
      cashbackAmount: order.cashbackAmount,
      createdAt: order.orderedAt,
      targetStatus: order.status,
      productName: pickText(order.productName, link.productName),
      productImage: pickText(order.productImage, link.productImage),
      shopName: pickText(order.shopName, link.shopName),
      category: pickText(order.category, link.category),
      estimatedCashbackRate: pickNumber(
        order.estimatedCashbackRate,
        link.estimatedCashbackRate,
      ),
      estimatedCashbackAmount: pickNumber(
        order.estimatedCashbackAmount,
        link.estimatedCashbackAmount,
      ),
    });
  }

  let result: { imported: number; updated: number; skipped: number };
  try {
    result = await db.$transaction(async (tx) => {
      for (const item of suspicious) {
        // Không tạo cảnh báo trùng nếu đơn bất thường vẫn còn trong báo cáo ở lần đồng bộ sau.
        const existingAlert = await tx.fraudAlert.findFirst({
          where: {
            userId: item.userId,
            kind: item.alert.kind,
            message: item.alert.message,
            status: "OPEN",
          },
          select: { id: true },
        });
        if (!existingAlert) {
          await tx.fraudAlert.create({
            data: {
              userId: item.userId,
              kind: item.alert.kind,
              message: item.alert.message,
              metadata: item.alert.metadata as Prisma.InputJsonValue,
            },
          });
        }
      }

      const existing: ExistingOrder[] = rows.length
        ? await tx.order.findMany({
            where: {
              providerOrderId: { in: rows.map((row) => row.providerOrderId) },
            },
            select: {
              id: true,
              providerOrderId: true,
              userId: true,
              status: true,
              cashbackAmount: true,
              productName: true,
              productImage: true,
              shopName: true,
              category: true,
              estimatedCashbackRate: true,
              estimatedCashbackAmount: true,
            },
          })
        : [];
      const existingByProviderId = new Map(
        existing.map((order) => [order.providerOrderId, order]),
      );

      let imported = 0;
      let updated = 0;
      let skipped = 0;

      for (const row of rows) {
        const { targetStatus, ...data } = row;
        const current = existingByProviderId.get(row.providerOrderId);

        if (!current) {
          // Tạo ở PENDING rồi đi theo đường hợp lệ tới trạng thái nhà cung cấp báo,
          // để trạng thái APPROVED/PAID vẫn đi qua bước cộng tiền.
          const created = await tx.order.create({
            data: { ...data, status: "PENDING" },
            select: { id: true, userId: true, status: true, cashbackAmount: true },
          });
          await advanceOrderStatus(tx, created, targetStatus);
          await createNotification(
            tx,
            orderImportedNotification({
              userId: row.userId,
              providerOrderId: row.providerOrderId,
              productName: row.productName,
              cashbackAmount: row.cashbackAmount,
            }),
          );
          imported += 1;
          continue;
        }

        // Không đụng tới đơn đã thuộc về người dùng khác.
        if (current.userId !== row.userId) {
          skipped += 1;
          continue;
        }

        const changed = await advanceOrderStatus(tx, current, targetStatus);
        const backfill = backfillData(current, row);
        if (backfill) {
          await tx.order.update({ where: { id: current.id }, data: backfill });
        }

        if (changed || backfill) {
          updated += 1;
        } else {
          skipped += 1;
        }
      }

      return { imported, updated, skipped };
    });
  } catch (error) {
    return fail(errorMessage(error));
  }

  const finishedAt = now();
  const summary = {
    imported: result.imported,
    updated: result.updated,
    skipped: result.skipped,
    flagged: suspicious.length,
    total: rows.length,
  };

  let runId: string | null = null;
  try {
    const run = await db.syncRun.create({
      data: {
        provider: provider.name,
        triggeredBy: options.triggeredBy,
        status: "SUCCESS",
        imported: summary.imported,
        updated: summary.updated,
        skipped: summary.skipped,
        flagged: summary.flagged,
        error: null,
        startedAt,
        finishedAt,
      },
      select: { id: true },
    });
    runId = run.id;
  } catch (error) {
    logger.error("sync_run_write_failed", { error: errorMessage(error) });
  }

  try {
    await recordAudit(
      {
        actorId: options.actorId ?? null,
        action: "ORDERS_SYNCED",
        targetType: runId ? "SyncRun" : undefined,
        targetId: runId ?? undefined,
        metadata: {
          provider: provider.name,
          triggeredBy: options.triggeredBy,
          ...summary,
        },
      },
      db,
    );
  } catch (error) {
    // Đồng bộ đã xong; lỗi ghi nhật ký không nên làm người dùng thấy thất bại.
    logger.error("audit_log_failed", {
      action: "ORDERS_SYNCED",
      error: errorMessage(error),
    });
  }

  logger.info("orders_synced", {
    provider: provider.name,
    triggeredBy: options.triggeredBy,
    actorId: options.actorId ?? null,
    ...summary,
  });

  return {
    ok: true,
    runId,
    provider: provider.name,
    ...summary,
    startedAt,
    finishedAt,
  };
}

export async function getLastSuccessfulSyncRun(
  db: PrismaClient = getDb(),
): Promise<{
  provider: string;
  imported: number;
  updated: number;
  finishedAt: Date;
} | null> {
  return db.syncRun.findFirst({
    where: { status: "SUCCESS" },
    orderBy: { finishedAt: "desc" },
    select: {
      provider: true,
      imported: true,
      updated: true,
      finishedAt: true,
    },
  });
}
