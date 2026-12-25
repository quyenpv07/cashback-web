import type { Metadata } from "next";
import { ResendVerificationButton } from "@/components/ResendVerificationButton";
import { ChangePasswordForm, RevokeOtherSessionsButton } from "@/components/SecurityForms";
import { formatDateTime } from "@/lib/format";
import { formatUnlockTime, evaluateWithdrawalCooldown } from "@/lib/fraud-rules";
import { getDb } from "@/lib/prisma";
import { requireUser } from "@/lib/session";

export const metadata: Metadata = {
  title: "Bảo mật tài khoản",
};

// Trang đọc cookie và dữ liệu theo người dùng nên không có phần tĩnh để prerender.
export const instant = false;

function formatUserAgent(userAgent: string | null): string {
  if (!userAgent) return "Không rõ thiết bị";
  return userAgent.length > 120 ? `${userAgent.slice(0, 120)}…` : userAgent;
}

export default async function SecurityPage() {
  const user = await requireUser();
  const db = getDb();

  const [freshUser, sessions] = await Promise.all([
    db.user.findUnique({
      where: { id: user.id },
      select: {
        email: true,
        emailVerifiedAt: true,
        passwordChangedAt: true,
        withdrawalLockedUntil: true,
      },
    }),
    db.session.findMany({
      where: { userId: user.id },
      orderBy: { lastUsedAt: "desc" },
      select: {
        id: true,
        ipAddress: true,
        userAgent: true,
        lastUsedAt: true,
        createdAt: true,
        expiresAt: true,
      },
    }),
  ]);

  const cooldown = freshUser
    ? evaluateWithdrawalCooldown({
        now: new Date(),
        withdrawalLockedUntil: freshUser.withdrawalLockedUntil,
        passwordChangedAt: freshUser.passwordChangedAt,
      })
    : { allowed: true as const };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold">Bảo mật tài khoản</h1>
        <p className="mt-1 text-stone-600">
          Quản lý xác thực email, mật khẩu và các phiên đăng nhập của bạn.
        </p>
      </div>

      {freshUser && (
        <section className="space-y-3 rounded-xl border border-stone-200 bg-white p-6">
          <h2 className="text-lg font-semibold">Email</h2>
          <p className="text-sm text-stone-700">{freshUser.email}</p>
          {freshUser.emailVerifiedAt ? (
            <p className="text-sm text-green-700">
              Đã xác thực lúc {formatDateTime(freshUser.emailVerifiedAt)}.
            </p>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-amber-700">
                Email chưa được xác thực. Bạn cần xác thực email trước khi rút
                tiền.
              </p>
              <ResendVerificationButton />
            </div>
          )}
        </section>
      )}

      {!cooldown.allowed && (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Chức năng rút tiền đang tạm khóa đến{" "}
          {formatUnlockTime(cooldown.unlockAt)}.
        </p>
      )}

      <section className="space-y-4 rounded-xl border border-stone-200 bg-white p-6">
        <h2 className="text-lg font-semibold">Đổi mật khẩu</h2>
        <ChangePasswordForm />
      </section>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">
            Phiên đăng nhập đang hoạt động ({sessions.length})
          </h2>
          <RevokeOtherSessionsButton />
        </div>

        {sessions.length === 0 ? (
          <p className="rounded-xl border border-dashed border-stone-300 bg-white p-6 text-center text-stone-500">
            Không có phiên đăng nhập nào.
          </p>
        ) : (
          <ul className="divide-y divide-stone-100 rounded-xl border border-stone-200 bg-white">
            {sessions.map((session) => {
              const isCurrent = session.id === user.sessionId;
              return (
                <li key={session.id} className="space-y-1 px-4 py-3 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-stone-800">
                      {formatUserAgent(session.userAgent)}
                    </span>
                    {isCurrent && (
                      <span className="rounded bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">
                        Phiên hiện tại
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-stone-500">
                    IP: {session.ipAddress ?? "Không rõ"} · Hoạt động gần nhất:{" "}
                    {formatDateTime(session.lastUsedAt)} · Đăng nhập lúc:{" "}
                    {formatDateTime(session.createdAt)}
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
