import { SubscriptionStatus } from '../generated/prisma/enums';

export interface SubscriptionRow {
  status: SubscriptionStatus;
  endsAt: Date | null;
  plan: { name: string; unlockLimit: number } | null;
  _count: { unlocks: number };
}

export function toCurrentSubscriptionView(
  row: SubscriptionRow,
  now = new Date(),
) {
  const isOver = row.endsAt !== null && row.endsAt <= now;
  const status =
    row.status === SubscriptionStatus.ACTIVE && isOver
      ? SubscriptionStatus.EXPIRED
      : row.status;

  const canUnlock = status === SubscriptionStatus.ACTIVE;
  const remainingUnlocks =
    canUnlock && row.plan
      ? Math.max(row.plan.unlockLimit - row._count.unlocks, 0)
      : 0;

  return {
    status,
    planName: row.plan?.name ?? null,
    remainingUnlocks,
    expiresAt: row.endsAt,
  };
}
