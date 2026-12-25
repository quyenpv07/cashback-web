import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";
import { PrismaClient } from "@/generated/prisma/client";
import { errorMessage, logger } from "./logger";

// Tạo client theo kiểu lười (lazy): chỉ kết nối khi thực sự có truy vấn.
// Nhờ vậy lúc build không cần DATABASE_URL.
// Ở môi trường dev, Next.js nạp lại module nhiều lần nên giữ cả pool pg và client
// trên globalThis để hot-reload không mở thêm kết nối mới.
//
// Runtime nối qua Transaction Pooler của Supabase (cổng 6543), dùng chung giới hạn
// kết nối của cả project, nên mỗi tiến trình chỉ giữ tối đa DB_POOL_MAX kết nối
// (mặc định 3) và đóng kết nối nhàn rỗi sau 10 giây.

const DEFAULT_DB_POOL_MAX = 3;
const DB_IDLE_TIMEOUT_MS = 10_000;

type GlobalWithPrisma = typeof globalThis & {
  prisma?: PrismaClient;
  prismaPool?: Pool;
};

const globalForPrisma = globalThis as GlobalWithPrisma;

// Đọc DB_POOL_MAX; giá trị thiếu / không hợp lệ / nhỏ hơn 1 thì dùng mặc định.
export function resolveDbPoolMax(
  raw: string | undefined = process.env.DB_POOL_MAX,
): number {
  if (raw === undefined || raw.trim() === "") return DEFAULT_DB_POOL_MAX;
  const parsed = Number(raw);
  if (!Number.isInteger(parsed) || parsed < 1) return DEFAULT_DB_POOL_MAX;
  return parsed;
}

export function getDb(): PrismaClient {
  if (!globalForPrisma.prisma) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("Thiếu biến môi trường DATABASE_URL");
    }

    if (!globalForPrisma.prismaPool) {
      const pool = new Pool({
        connectionString,
        max: resolveDbPoolMax(),
        idleTimeoutMillis: DB_IDLE_TIMEOUT_MS,
      });
      // pg ném sự kiện 'error' khi một kết nối nhàn rỗi bị server cắt; không bắt thì
      // tiến trình có thể sập. Ghi log rồi để pool tự tạo kết nối mới khi cần.
      pool.on("error", (error) => {
        logger.error("db_pool_error", { error: errorMessage(error) });
      });
      globalForPrisma.prismaPool = pool;
    }

    const adapter = new PrismaPg(globalForPrisma.prismaPool);
    globalForPrisma.prisma = new PrismaClient({ adapter });
  }
  return globalForPrisma.prisma;
}
