import Link from "next/link";
import { logoutAction } from "@/app/auth-actions";
import { getCurrentUser } from "@/lib/session";

// Thành phần đọc phiên đăng nhập. Nằm trong <Suspense> ở layout để phần còn lại của trang
// vẫn được prerender tĩnh; phần này chỉ hiện ra khi server trả về.
export async function UserNav() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="ml-auto flex items-center gap-2 text-sm">
        <Link
          href="/dang-nhap"
          className="rounded-md px-3 py-1.5 font-medium text-stone-600 hover:bg-stone-100 hover:text-stone-900"
        >
          Đăng nhập
        </Link>
        <Link
          href="/dang-ky"
          className="rounded-md bg-orange-600 px-3 py-1.5 font-semibold text-white hover:bg-orange-700"
        >
          Đăng ký
        </Link>
      </div>
    );
  }

  return (
    <div className="ml-auto flex items-center gap-3 text-sm">
      {user.role === "ADMIN" && (
        <Link
          href="/admin"
          className="rounded-md px-3 py-1.5 font-medium text-orange-700 hover:bg-orange-50"
        >
          Admin
        </Link>
      )}
      <span className="font-medium text-stone-700">{user.name}</span>
      <form action={logoutAction}>
        <button
          type="submit"
          className="rounded-md px-3 py-1.5 font-medium text-stone-600 hover:bg-stone-100 hover:text-stone-900"
        >
          Đăng xuất
        </button>
      </form>
    </div>
  );
}
