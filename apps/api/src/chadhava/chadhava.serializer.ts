import type { Prisma } from '@prisma/client';
import type { ChadhavaEvent, ChadhavaItem, ChadhavaOrder } from '@poozari/shared';

export const chadhavaEventInclude = {
  temple: { include: { city: { select: { name: true } } } },
  items: { orderBy: [{ sortOrder: 'asc' }, { priceInr: 'asc' }] },
} satisfies Prisma.ChadhavaEventInclude;

export const chadhavaOrderInclude = {
  event: { include: { temple: { select: { name: true } } } },
  items: { orderBy: { priceInr: 'desc' } },
} satisfies Prisma.ChadhavaOrderInclude;

export function serializeChadhavaItem(item: any): ChadhavaItem {
  return {
    id: item.id,
    eventId: item.eventId,
    name: item.name,
    nameHi: item.nameHi,
    description: item.description,
    imageUrl: item.imageUrl ?? null,
    priceInr: item.priceInr,
    maxQuantity: item.maxQuantity,
    archived: item.archived,
    sortOrder: item.sortOrder,
  };
}

/**
 * @param includeArchived admin views see every item; the public site only the
 *   ones that can still be ordered.
 */
export function serializeChadhavaEvent(
  event: any,
  { includeArchived = false, now = new Date() } = {},
): ChadhavaEvent {
  const items = (event.items ?? [])
    .filter((item: any) => includeArchived || !item.archived)
    .map(serializeChadhavaItem);
  const orderable = items.filter((item: ChadhavaItem) => !item.archived);
  return {
    id: event.id,
    slug: event.slug,
    title: event.title,
    titleHi: event.titleHi,
    summary: event.summary,
    summaryHi: event.summaryHi,
    description: event.description,
    descriptionHi: event.descriptionHi,
    images: event.images ?? [],
    templeId: event.templeId ?? null,
    temple: event.temple
      ? {
          id: event.temple.id,
          name: event.temple.name,
          slug: event.temple.slug,
          cityName: event.temple.city?.name ?? null,
        }
      : null,
    scheduleLabel: event.scheduleLabel,
    scheduleLabelHi: event.scheduleLabelHi,
    eventDate: event.eventDate?.toISOString() ?? null,
    bookingClosesAt: event.bookingClosesAt?.toISOString() ?? null,
    bookingClosed: isBookingClosed(event, now),
    benefits: event.benefits ?? [],
    isActive: event.isActive,
    sortOrder: event.sortOrder,
    fromPriceInr: orderable.length ? Math.min(...orderable.map((i: ChadhavaItem) => i.priceInr)) : null,
    items,
  };
}

export function isBookingClosed(
  event: { bookingClosesAt?: Date | null },
  now = new Date(),
): boolean {
  return Boolean(event.bookingClosesAt && event.bookingClosesAt.getTime() <= now.getTime());
}

export function serializeChadhavaOrder(order: any): ChadhavaOrder {
  return {
    id: order.id,
    reference: order.reference,
    customerId: order.customerId,
    eventId: order.eventId,
    event: {
      id: order.event.id,
      slug: order.event.slug,
      title: order.event.title,
      titleHi: order.event.titleHi,
      imageUrl: order.event.images?.[0] ?? null,
      templeName: order.event.temple?.name ?? null,
      scheduleLabel: order.event.scheduleLabel,
      scheduleLabelHi: order.event.scheduleLabelHi,
    },
    status: order.status,
    paymentStatus: order.paymentStatus,
    devoteeName: order.devoteeName,
    gotra: order.gotra,
    sankalp: order.sankalp,
    contactPhone: order.contactPhone,
    contactEmail: order.contactEmail ?? null,
    amountInr: order.amountInr,
    items: (order.items ?? []).map((item: any) => ({
      id: item.id,
      itemId: item.itemId ?? null,
      name: item.name,
      nameHi: item.nameHi,
      priceInr: item.priceInr,
      quantity: item.quantity,
    })),
    videoUrl: order.videoUrl ?? null,
    thumbnailUrl: order.thumbnailUrl ?? null,
    paidAt: order.paidAt?.toISOString() ?? null,
    completedAt: order.completedAt?.toISOString() ?? null,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
  };
}
