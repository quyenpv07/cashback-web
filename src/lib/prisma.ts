import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

// Tạo client theo kiểu lười (lazy): chỉ kết nối khi thực sự có truy vấn.
// Nhờ vậy lúc build không cần DATABASE_URL.
// Ở môi trường dev, Next.js nạp lại module nhiều lần nên giữ client trên globalThis
// để không mở quá nhiều kết nối.

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

export function getDb(): PrismaClient {
  if (!globalForPrisma.prisma) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error("Thiếu biến môi trường DATABASE_URL");
    }
    const adapter = new PrismaPg({ connectionString });
    globalForPrisma.prisma = new PrismaClient({ adapter });
  }
  return globalForPrisma.prisma;
}
