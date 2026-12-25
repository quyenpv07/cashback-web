import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // Các lệnh CLI (prisma migrate deploy / db push / studio...) đi qua kết nối trực tiếp
    // DIRECT_URL (cổng 5432), vì Transaction Pooler không hỗ trợ đầy đủ câu lệnh session.
    // Runtime của ứng dụng vẫn dùng DATABASE_URL (cổng 6543). Không có DIRECT_URL thì
    // quay về DATABASE_URL. `prisma generate` không kết nối database nên không bắt buộc.
    url: process.env.DIRECT_URL || process.env.DATABASE_URL || "",
  },
});
