import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // `prisma generate` (chạy khi cài đặt/build) không kết nối database nên không được
    // bắt buộc có DATABASE_URL. Các lệnh cần kết nối (migrate) sẽ báo lỗi kết nối nếu thiếu.
    url: process.env.DATABASE_URL ?? "",
  },
});
