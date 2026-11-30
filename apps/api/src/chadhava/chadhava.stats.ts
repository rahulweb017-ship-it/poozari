import { ChadhavaStatus } from '@poozari/shared';
import type { PrismaService } from '../prisma/prisma.service';

/** Statuses after payment. */
export const CHADHAVA_PAID_STATUSES: ChadhavaStatus[] = [
  ChadhavaStatus.CONFIRMED,
  ChadhavaStatus.COMPLETED,
];

/**
 * Paid orders, those still waiting for their video, and revenue.
 *
 * A plain function rather than a ChadhavaService method so the admin
 * dashboard can use it without importing ChadhavaModule: that module needs
 * PaymentsModule, which already imports AdminModule, and the import would
 * close a cycle.
 */
export async function chadhavaStats(prisma: PrismaService) {
  const [paidOrders, awaitingVideo, revenue] = await Promise.all([
    prisma.chadhavaOrder.count({ where: { status: { in: CHADHAVA_PAID_STATUSES } } }),
    prisma.chadhavaOrder.count({ where: { status: ChadhavaStatus.CONFIRMED } }),
    prisma.chadhavaOrder.aggregate({
      _sum: { amountInr: true },
      where: { status: { in: CHADHAVA_PAID_STATUSES } },
    }),
  ]);
  return { paidOrders, awaitingVideo, revenueInr: revenue._sum.amountInr ?? 0 };
}
