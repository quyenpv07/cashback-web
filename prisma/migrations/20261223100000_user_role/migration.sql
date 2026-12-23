-- Vai trò người dùng. Mặc định USER; cấp quyền admin bằng SQL:
--   UPDATE "User" SET "role" = 'ADMIN' WHERE "email" = 'admin@example.com';
CREATE TYPE "Role" AS ENUM ('USER', 'ADMIN');
ALTER TABLE "User" ADD COLUMN "role" "Role" NOT NULL DEFAULT 'USER';
