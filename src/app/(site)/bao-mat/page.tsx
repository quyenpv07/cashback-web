import type { Metadata } from "next";
import { ResendVerificationButton } from "@/components/ResendVerificationButton";
import {
  ChangePasswordForm,
  RevokeOtherSessionsButton,
} from "@/components/SecurityForms";
import { IconCheck, IconClock, IconShield } from "@/components/icons";
import { formatDateTime } from "@/lib/format";
import {
  formatUnlockTime,
  evaluateWithdrawalCooldown,
} from "@/lib/fraud-rules";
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
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border-[1.5px] border-line bg-gold text-ink shadow-[2px_2px_0_0_#4A2511]">
          <IconShield className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-2xl font-black tracking-tight text-ink">
            Bảo mật tài khoản
          </h1>
          <p className="mt-0.5 text-sm text-ink-soft">
            Quản lý xác thực email, mật khẩu và các phiên đăng nhập của bạn.
          </p>
        </div>
      </div>

      {freshUser && (
        <section className="card space-y-3 p-4 sm:p-5">
          <h2 className="text-base font-extrabold text-ink">Email</h2>
          <p className="break-all rounded-xl bg-cream px-3 py-2 text-sm font-semibold text-ink">
            {freshUser.email}
          </p>
          {freshUser.emailVerifiedAt ? (
            <p className="alert-success flex items-center gap-2 !py-2.5">
              <IconCheck className="h-4 w-4 shrink-0" />
              Đã xác thực lúc {formatDateTime(freshUser.emailVerifiedAt)}.
            </p>
          ) : (
            <div className="space-y-3">
              <p className="alert-warning">
                Email chưa được xác thực. Bạn cần xác thực email trước khi rút
                tiền.
              </p>
              <ResendVerificationButton />
            </div>
          )}
        </section>
      )}

      {!cooldown.allowed && (
        <p className="alert-warning flex items-start gap-2">
          <IconClock className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Chức năng rút tiền đang tạm khóa đến{" "}
            <strong>{formatUnlockTime(cooldown.unlockAt)}</strong>.
          </span>
        </p>
      )}

      <section className="card space-y-4 p-4 sm:p-5">
        <h2 className="text-base font-extrabold text-ink">Đổi mật khẩu</h2>
        <ChangePasswordForm />
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-extrabold text-ink">
            Phiên đăng nhập đang hoạt động ({sessions.length})
          </h2>
          <RevokeOtherSessionsButton />
        </div>

        {sessions.length === 0 ? (
          <p className="rounded-2xl border-[1.5px] border-dashed border-line/30 bg-paper p-6 text-center text-sm text-ink-soft">
            Không có phiên đăng nhập nào.
          </p>
        ) : (
          <ul className="space-y-3">
            {sessions.map((session) => {
              const isCurrent = session.id === user.sessionId;
              return (
                <li key={session.id} className="card space-y-2 p-4 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="break-words font-extrabold text-ink">
                      {formatUserAgent(session.userAgent)}
                    </span>
                    {isCurrent && (
                      <span className="pill bg-[#DCFCE7] text-[#166534]">
                        Phiên hiện tại
                      </span>
                    )}
                  </div>
                  <dl className="dashed-divider grid grid-cols-1 gap-1.5 pt-2 text-xs text-ink-soft">
                    <div className="flex justify-between gap-3">
                      <dt>Địa chỉ IP</dt>
                      <dd className="text-right font-mono text-ink">
                        {session.ipAddress ?? "Không rõ"}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt>Hoạt động gần nhất</dt>
                      <dd className="text-right font-semibold text-ink">
                        {formatDateTime(session.lastUsedAt)}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt>Đăng nhập lúc</dt>
                      <dd className="text-right font-semibold text-ink">
                        {formatDateTime(session.createdAt)}
                      </dd>
                    </div>
                  </dl>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
