import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Đăng nhập",
};

// Trang đọc cookie để biết người dùng đã đăng nhập chưa, nên không có phần tĩnh để prerender.
export const instant = false;

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect("/");
  }

  return (
    <div className="mx-auto max-w-sm space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Đăng nhập</h1>
        <p className="mt-1 text-stone-600">
          Đăng nhập để xem đơn hàng và số dư của bạn.
        </p>
      </div>
      <div className="rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
        <LoginForm />
      </div>
    </div>
  );
}
