import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RegisterForm } from "@/components/RegisterForm";
import { isBetaInviteRequired } from "@/lib/beta";
import { getCurrentUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Đăng ký",
};

// Trang đọc cookie để biết người dùng đã đăng nhập chưa, nên không có phần tĩnh để prerender.
export const instant = false;

export default async function RegisterPage() {
  const user = await getCurrentUser();
  if (user) {
    redirect("/");
  }

  return (
    <div className="mx-auto max-w-sm space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Đăng ký</h1>
        <p className="mt-1 text-stone-600">
          Tạo tài khoản để bắt đầu nhận hoàn tiền.
        </p>
      </div>
      <div className="rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
        <RegisterForm betaInviteRequired={isBetaInviteRequired()} />
      </div>
    </div>
  );
}
