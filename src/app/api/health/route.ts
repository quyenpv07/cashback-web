import { connection } from "next/server";
import { errorMessage, logger } from "@/lib/logger";
import { getDb } from "@/lib/prisma";

// Endpoint giám sát: 200 khi ứng dụng và database hoạt động, 503 khi có sự cố.
// Dùng cho uptime monitor hoặc health check của nền tảng triển khai.
// Luôn chạy theo từng request, không cache.
export async function GET() {
  await connection();

  try {
    await getDb().$queryRaw`SELECT 1`;
    return Response.json(
      { status: "ok", database: "ok", time: new Date().toISOString() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    logger.error("health_check_failed", { error: errorMessage(error) });
    return Response.json(
      { status: "error", database: "error", time: new Date().toISOString() },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
