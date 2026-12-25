import { verifyCronAuthorization } from "@/lib/cron-auth";
import { errorMessage, logger } from "@/lib/logger";
import { syncSystemOrders } from "@/lib/order-sync";

// Endpoint cho cron bên ngoài (Vercel Cron, GitHub Actions, hệ thống cron...):
// POST /api/cron/sync-orders với header "Authorization: Bearer <CRON_SECRET>".
// Mỗi lần gọi đồng bộ đơn của tất cả người dùng một lần và ghi SyncRun.

export async function POST(request: Request) {
  const auth = verifyCronAuthorization(
    request.headers.get("authorization"),
    process.env.CRON_SECRET,
  );
  if (!auth.ok) {
    return Response.json(
      { ok: false, error: auth.message },
      { status: auth.status, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const result = await syncSystemOrders({ triggeredBy: "CRON" });
    if (!result.ok) {
      return Response.json(
        { ok: false, error: result.error, runId: result.runId },
        { status: 502, headers: { "Cache-Control": "no-store" } },
      );
    }

    return Response.json(
      {
        ok: true,
        runId: result.runId,
        provider: result.provider,
        imported: result.imported,
        updated: result.updated,
        skipped: result.skipped,
        flagged: result.flagged,
        total: result.total,
        startedAt: result.startedAt.toISOString(),
        finishedAt: result.finishedAt.toISOString(),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    logger.error("cron_sync_failed", { error: errorMessage(error) });
    return Response.json(
      { ok: false, error: "Đồng bộ đơn hàng thất bại." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }
}
