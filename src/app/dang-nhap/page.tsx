import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { IconLogo } from "@/components/icons";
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
    <div className="mx-auto max-w-sm space-y-5">
      <div className="space-y-2 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border-[1.5px] border-line bg-gold text-ink shadow-[3px_3px_0_0_#4A2511]">
          <IconLogo className="h-7 w-7" />
        </span>
        <h1 className="text-2xl font-black tracking-tight text-ink">
          Đăng nhập
        </h1>
        <p className="text-sm text-ink-soft">
          Đăng nhập để xem đơn hàng và số dư của bạn.
        </p>
      </div>
      <div className="card p-5 sm:p-6">
        <LoginForm />
      </div>
    </div>
  );
}
