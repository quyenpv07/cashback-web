import type { Prisma } from "@/generated/prisma/client";

// Transaction giả lưu trong bộ nhớ, đủ để kiểm tra logic sổ cái và máy trạng thái
// mà không cần database. Mô phỏng ràng buộc unique (orderId, type) và (withdrawalId, type).

export type LedgerRow = {
  userId: string;
  type: string;
  amount: number;
  orderId?: string | null;
  withdrawalId?: string | null;
};

export type NotificationRow = {
  userId: string;
  type: string;
  title: string;
  body: string;
  href?: string | null;
};

export type AuditRow = {
  actorId?: string | null;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  metadata?: Record<string, unknown> | null;
};

export type FakeUserRow = {
  id: string;
  email: string;
  name: string;
  passwordHash?: string;
  role?: "USER" | "ADMIN";
  status?: "ACTIVE" | "LOCKED" | "SUSPENDED";
  lockedReason?: string | null;
  emailVerifiedAt?: Date | null;
  passwordChangedAt?: Date | null;
  withdrawalLockedUntil?: Date | null;
  createdAt?: Date;
};

export type FakeAuthTokenRow = {
  id: string;
  userId: string;
  type: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt?: Date | null;
  createdAt: Date;
};

export type FakeSessionRow = {
  id: string;
  userId: string;
  tokenHash: string;
  ipAddress?: string | null;
  userAgent?: string | null;
  lastUsedAt: Date;
  expiresAt: Date;
  createdAt: Date;
};

export type FakeTxOptions = {
  // Mặc định: người dùng đang hoạt động và đã xác thực email.
  users?: FakeUserRow[];
  authTokens?: FakeAuthTokenRow[];
  sessions?: FakeSessionRow[];
  now?: Date;
};

let idCounter = 0;
const nextId = (prefix: string) => `${prefix}-${++idCounter}`;

export function createFakeTx(options: FakeTxOptions = {}) {
  const ledger: LedgerRow[] = [];
  const orders = new Map<string, { status: string }>();
  const withdrawals = new Map<string, { status: string; processedAt?: Date }>();
  const notifications: NotificationRow[] = [];
  const audits: AuditRow[] = [];
  const now = options.now ?? new Date();

  const users = new Map<string, FakeUserRow>();
  for (const user of options.users ?? []) {
    users.set(user.id, {
      role: "USER",
      status: "ACTIVE",
      emailVerifiedAt: new Date("2026-01-01T00:00:00Z"),
      ...user,
    });
  }

  const authTokens = new Map<string, FakeAuthTokenRow>();
  for (const token of options.authTokens ?? []) {
    authTokens.set(token.id, { usedAt: null, ...token });
  }

  const sessions = new Map<string, FakeSessionRow>();
  for (const session of options.sessions ?? []) {
    sessions.set(session.id, {
      ipAddress: null,
      userAgent: null,
      ...session,
    });
  }

  const isDuplicate = (row: LedgerRow) =>
    ledger.some(
      (r) =>
        r.type === row.type &&
        ((row.orderId && r.orderId === row.orderId) ||
          (row.withdrawalId && r.withdrawalId === row.withdrawalId)),
    );

  function matchesUserWhere(
    user: FakeUserRow,
    where: Record<string, unknown> | undefined,
  ): boolean {
    if (!where) return true;
    for (const [key, value] of Object.entries(where)) {
      if (key === "OR" && Array.isArray(value)) {
        if (
          !value.some((clause) =>
            matchesUserWhere(user, clause as Record<string, unknown>),
          )
        ) {
          return false;
        }
        continue;
      }
      const fieldValue = (user as Record<string, unknown>)[key];
      if (value && typeof value === "object" && "contains" in value) {
        const needle = String((value as { contains: unknown }).contains).toLowerCase();
        if (typeof fieldValue !== "string" || !fieldValue.toLowerCase().includes(needle)) {
          return false;
        }
      } else if (fieldValue !== value) {
        return false;
      }
    }
    return true;
  }

  const tx = {
    order: {
      update: async ({ where, data }: { where: { id: string }; data: { status: string } }) => {
        orders.set(where.id, { status: data.status });
      },
    },
    withdrawal: {
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: { status: string; processedAt: Date };
      }) => {
        withdrawals.set(where.id, data);
      },
    },
    walletTransaction: {
      createMany: async ({
        data,
        skipDuplicates,
      }: {
        data: LedgerRow | LedgerRow[];
        skipDuplicates?: boolean;
      }) => {
        for (const row of [data].flat()) {
          if (isDuplicate(row)) {
            if (skipDuplicates) continue;
            throw new Error("Unique constraint violation");
          }
          ledger.push(row);
        }
      },
      findUnique: async ({
        where,
      }: {
        where: { orderId_type: { orderId: string; type: string } };
      }) => {
        const { orderId, type } = where.orderId_type;
        return ledger.find((r) => r.orderId === orderId && r.type === type) ?? null;
      },
    },
    notification: {
      create: async ({ data }: { data: NotificationRow }) => {
        notifications.push(data);
        return data;
      },
    },
    auditLog: {
      create: async ({ data }: { data: AuditRow }) => {
        audits.push(data);
        return data;
      },
    },
    user: {
      findUnique: async ({
        where,
        select,
      }: {
        where: { id?: string; email?: string };
        select?: Record<string, boolean>;
      }) => {
        const user =
          where.id !== undefined
            ? users.get(where.id)
            : [...users.values()].find((item) => item.email === where.email);
        if (!user) return null;
        if (!select) return user;
        const picked: Record<string, unknown> = {};
        for (const key of Object.keys(select)) {
          if (select[key]) picked[key] = (user as Record<string, unknown>)[key];
        }
        return picked;
      },
      findMany: async ({
        where,
        take,
      }: {
        where?: Record<string, unknown>;
        take?: number;
      } = {}) => {
        const matched = [...users.values()].filter((user) =>
          matchesUserWhere(user, where),
        );
        return take !== undefined ? matched.slice(0, take) : matched;
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<FakeUserRow>;
      }) => {
        const existing = users.get(where.id);
        if (!existing) throw new Error("User not found");
        const updated = { ...existing, ...data };
        users.set(where.id, updated);
        return updated;
      },
    },
    authToken: {
      create: async ({ data }: { data: Omit<FakeAuthTokenRow, "id" | "usedAt" | "createdAt"> }) => {
        const token: FakeAuthTokenRow = {
          id: nextId("token"),
          usedAt: null,
          createdAt: now,
          ...data,
        };
        authTokens.set(token.id, token);
        return token;
      },
      findUnique: async ({ where }: { where: { tokenHash: string } }) => {
        const token = [...authTokens.values()].find(
          (item) => item.tokenHash === where.tokenHash,
        );
        if (!token) return null;
        const user = users.get(token.userId);
        return {
          ...token,
          user: user
            ? { id: user.id, email: user.email, name: user.name }
            : undefined,
        };
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: { userId?: string; type?: string; usedAt?: null; id?: string };
        data: { usedAt: Date | null };
      }) => {
        let count = 0;
        for (const token of authTokens.values()) {
          if (where.userId !== undefined && token.userId !== where.userId) continue;
          if (where.type !== undefined && token.type !== where.type) continue;
          if (where.id !== undefined && token.id !== where.id) continue;
          if (where.usedAt === null && token.usedAt !== null) continue;
          token.usedAt = data.usedAt;
          count++;
        }
        return { count };
      },
    },
    session: {
      deleteMany: async ({
        where,
      }: {
        where?: { userId?: string; id?: { not: string } };
      } = {}) => {
        let count = 0;
        for (const [id, session] of sessions) {
          if (where?.userId !== undefined && session.userId !== where.userId) continue;
          if (where?.id && "not" in where.id && id === where.id.not) continue;
          sessions.delete(id);
          count++;
        }
        return { count };
      },
    },
  };

  return {
    tx: tx as unknown as Prisma.TransactionClient,
    ledger,
    orders,
    withdrawals,
    notifications,
    audits,
    users,
    authTokens,
    sessions,
    balance: (userId: string) =>
      ledger.filter((r) => r.userId === userId).reduce((sum, r) => sum + r.amount, 0),
  };
}
