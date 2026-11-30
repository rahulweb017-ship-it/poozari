import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import {
  ChadhavaStatus,
  type ChadhavaEventInput,
  type ChadhavaItemInput,
  type CreateChadhavaOrderInput,
  makeChadhavaReference,
  PaymentStatus,
  type UpdateChadhavaEventInput,
  type UpdateChadhavaItemInput,
  type UploadVideoInput,
} from '@poozari/shared';
import { EmailService } from '../email/email.service';
import { chadhavaConfirmation, chadhavaVideoReady } from '../email/email.templates';
import { PaymentGatewayService } from '../payments/payment-gateway.service';
import { PrismaService } from '../prisma/prisma.service';
import { PushService } from '../push/push.service';
import { STORAGE } from '../storage/storage.module';
import type { ObjectStorage } from '../storage/storage.service';
import {
  chadhavaEventInclude,
  chadhavaOrderInclude,
  isBookingClosed,
  serializeChadhavaEvent,
  serializeChadhavaItem,
  serializeChadhavaOrder,
} from './chadhava.serializer';
import { CHADHAVA_PAID_STATUSES, chadhavaStats } from './chadhava.stats';

interface PaymentVerificationInput {
  razorpay_order_id?: string;
  razorpay_payment_id?: string;
  razorpay_signature?: string;
}

/** One-off events stay listed for a day after their date, then drop off. */
const PAST_EVENT_GRACE_MS = 24 * 60 * 60 * 1000;

/** Statuses after payment: the only ones an admin can attach a video to. */
const PAID_STATUSES = CHADHAVA_PAID_STATUSES;

@Injectable()
export class ChadhavaService {
  private readonly logger = new Logger(ChadhavaService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: PaymentGatewayService,
    private readonly email: EmailService,
    private readonly push: PushService,
    private readonly config: ConfigService,
    @Inject(STORAGE) private readonly storage: ObjectStorage,
  ) {}

  /* ------------------------------ Public ------------------------------ */

  async listPublic() {
    const now = new Date();
    const events = await this.prisma.chadhavaEvent.findMany({
      where: {
        isActive: true,
        OR: [
          { eventDate: null },
          { eventDate: { gte: new Date(now.getTime() - PAST_EVENT_GRACE_MS) } },
        ],
      },
      include: chadhavaEventInclude,
      orderBy: [{ sortOrder: 'asc' }, { eventDate: 'asc' }, { createdAt: 'desc' }],
    });
    return events.map((event) => serializeChadhavaEvent(event, { now }));
  }

  async getPublic(slug: string) {
    const event = await this.prisma.chadhavaEvent.findUnique({
      where: { slug },
      include: chadhavaEventInclude,
    });
    if (!event || !event.isActive) throw new NotFoundException('Chadhava not found');
    return serializeChadhavaEvent(event);
  }

  /* ------------------------------ Orders ------------------------------ */

  async createOrder(customerId: string, input: CreateChadhavaOrderInput) {
    const event = await this.prisma.chadhavaEvent.findUnique({
      where: { id: input.eventId },
      include: { items: true },
    });
    if (!event || !event.isActive) throw new NotFoundException('Chadhava not found');
    if (isBookingClosed(event)) {
      throw new BadRequestException('Bookings for this chadhava have closed');
    }

    // Prices come from the database, never the request.
    const byId = new Map(event.items.map((item) => [item.id, item]));
    const lines = input.items.map(({ itemId, quantity }) => {
      const item = byId.get(itemId);
      if (!item || item.archived) {
        throw new BadRequestException('One of the chosen offerings is no longer available');
      }
      if (quantity > item.maxQuantity) {
        throw new BadRequestException(
          `You can offer at most ${item.maxQuantity} of "${item.name}" in one order`,
        );
      }
      return { item, quantity };
    });
    const amountInr = lines.reduce((sum, { item, quantity }) => sum + item.priceInr * quantity, 0);

    const order = await this.prisma.chadhavaOrder.create({
      data: {
        reference: makeChadhavaReference(),
        customerId,
        eventId: event.id,
        devoteeName: input.devoteeName,
        gotra: input.gotra ?? '',
        sankalp: input.sankalp ?? '',
        contactPhone: input.contactPhone,
        contactEmail: input.contactEmail,
        amountInr,
        items: {
          create: lines.map(({ item, quantity }) => ({
            itemId: item.id,
            name: item.name,
            nameHi: item.nameHi,
            priceInr: item.priceInr,
            quantity,
          })),
        },
      },
      include: chadhavaOrderInclude,
    });
    return serializeChadhavaOrder(order);
  }

  async listForCustomer(customerId: string) {
    const orders = await this.prisma.chadhavaOrder.findMany({
      where: { customerId },
      include: chadhavaOrderInclude,
      orderBy: { createdAt: 'desc' },
    });
    return orders.map(serializeChadhavaOrder);
  }

  async getForCustomer(customerId: string, id: string) {
    return serializeChadhavaOrder(await this.findOwned(customerId, id));
  }

  async createPaymentOrder(customerId: string, id: string) {
    const order = await this.findOwned(customerId, id);
    if (order.status !== ChadhavaStatus.PENDING_PAYMENT) {
      throw new BadRequestException('This chadhava is already paid');
    }
    const event = await this.prisma.chadhavaEvent.findUnique({ where: { id: order.eventId } });
    if (!event?.isActive || isBookingClosed(event)) {
      throw new BadRequestException('Bookings for this chadhava have closed');
    }

    const gatewayOrder = await this.gateway.createOrder(
      order.amountInr,
      order.reference,
      `order_dev_chadhava_${order.id}`,
    );
    await this.prisma.chadhavaOrder.update({
      where: { id },
      data: { razorpayOrderId: gatewayOrder.orderId, paymentStatus: PaymentStatus.CREATED },
    });
    return gatewayOrder;
  }

  async verifyPayment(customerId: string, id: string, input: PaymentVerificationInput) {
    const order = await this.findOwned(customerId, id);
    if (PAID_STATUSES.includes(order.status as ChadhavaStatus)) {
      return serializeChadhavaOrder(order);
    }
    if (order.status !== ChadhavaStatus.PENDING_PAYMENT || !order.razorpayOrderId) {
      throw new BadRequestException('Create a payment order before verifying payment');
    }
    if (input.razorpay_order_id && input.razorpay_order_id !== order.razorpayOrderId) {
      throw new BadRequestException('Payment order does not match this chadhava');
    }
    if (!this.gateway.verifySignature(input)) {
      await this.prisma.chadhavaOrder.update({
        where: { id },
        data: { paymentStatus: PaymentStatus.FAILED },
      });
      throw new BadRequestException('Payment signature verification failed');
    }

    await this.settle(
      order.id,
      input.razorpay_payment_id ?? `pay_dev_chadhava_${order.id}`,
      input.razorpay_signature ?? 'dev',
    );
    return serializeChadhavaOrder(await this.findOwned(customerId, id));
  }

  /**
   * Mark an order paid, exactly once. The browser callback and the webhook
   * can both arrive for one payment; the conditional update lets only the
   * first through, so the confirmation goes out once.
   */
  private async settle(orderId: string, paymentId: string, signature: string) {
    const claimed = await this.prisma.chadhavaOrder.updateMany({
      where: { id: orderId, status: ChadhavaStatus.PENDING_PAYMENT },
      data: {
        status: ChadhavaStatus.CONFIRMED,
        paymentStatus: PaymentStatus.PAID,
        razorpayPaymentId: paymentId,
        razorpaySignature: signature,
        paidAt: new Date(),
      },
    });
    if (claimed.count === 1) await this.notifyConfirmed(orderId);
    return claimed.count === 1;
  }

  /** Settle whichever chadhava order owns this Razorpay order. Called by the webhook. */
  async settleByOrderId(razorpayOrderId: string, paymentId: string): Promise<boolean> {
    const order = await this.prisma.chadhavaOrder.findFirst({ where: { razorpayOrderId } });
    if (!order) return false;
    if (order.status === ChadhavaStatus.PENDING_PAYMENT) {
      await this.settle(order.id, paymentId, 'webhook');
    }
    return true;
  }

  /** Record a webhook-reported failure, without touching a paid order. */
  async failByOrderId(razorpayOrderId: string): Promise<boolean> {
    const order = await this.prisma.chadhavaOrder.findFirst({ where: { razorpayOrderId } });
    if (!order) return false;
    await this.prisma.chadhavaOrder.updateMany({
      where: { id: order.id, status: ChadhavaStatus.PENDING_PAYMENT },
      data: { paymentStatus: PaymentStatus.FAILED },
    });
    return true;
  }

  private async findOwned(customerId: string, id: string) {
    const order = await this.prisma.chadhavaOrder.findUnique({
      where: { id },
      include: chadhavaOrderInclude,
    });
    if (!order) throw new NotFoundException('Chadhava order not found');
    if (order.customerId !== customerId) throw new ForbiddenException();
    return order;
  }

  /* ------------------------------ Admin ------------------------------ */

  async adminListEvents() {
    const events = await this.prisma.chadhavaEvent.findMany({
      include: chadhavaEventInclude,
      orderBy: [{ isActive: 'desc' }, { sortOrder: 'asc' }, { createdAt: 'desc' }],
    });
    return events.map((event) => serializeChadhavaEvent(event, { includeArchived: true }));
  }

  async adminCreateEvent(input: ChadhavaEventInput) {
    try {
      const event = await this.prisma.chadhavaEvent.create({
        data: { ...input, templeId: input.templeId ?? null },
        include: chadhavaEventInclude,
      });
      return serializeChadhavaEvent(event, { includeArchived: true });
    } catch (error) {
      guardWrite(error, 'chadhava');
    }
  }

  async adminUpdateEvent(id: string, input: UpdateChadhavaEventInput) {
    try {
      const event = await this.prisma.chadhavaEvent.update({
        where: { id },
        data: input,
        include: chadhavaEventInclude,
      });
      return serializeChadhavaEvent(event, { includeArchived: true });
    } catch (error) {
      guardWrite(error, 'chadhava');
    }
  }

  /** Events with orders are history: they can be deactivated, not deleted. */
  async adminDeleteEvent(id: string) {
    const orders = await this.prisma.chadhavaOrder.count({ where: { eventId: id } });
    if (orders > 0) {
      throw new BadRequestException(
        'This chadhava has orders, so it cannot be deleted. Deactivate it instead.',
      );
    }
    try {
      await this.prisma.chadhavaEvent.delete({ where: { id } });
      return { ok: true as const };
    } catch (error) {
      guardWrite(error, 'chadhava');
    }
  }

  async adminCreateItem(eventId: string, input: ChadhavaItemInput) {
    const event = await this.prisma.chadhavaEvent.findUnique({ where: { id: eventId } });
    if (!event) throw new NotFoundException('Chadhava not found');
    const item = await this.prisma.chadhavaItem.create({
      data: { ...input, imageUrl: input.imageUrl || null, eventId },
    });
    return serializeChadhavaItem(item);
  }

  async adminUpdateItem(itemId: string, input: UpdateChadhavaItemInput) {
    const data: Prisma.ChadhavaItemUpdateInput = { ...input };
    if (input.imageUrl !== undefined) data.imageUrl = input.imageUrl || null;
    try {
      const item = await this.prisma.chadhavaItem.update({ where: { id: itemId }, data });
      return serializeChadhavaItem(item);
    } catch (error) {
      guardWrite(error, 'offering');
    }
  }

  /**
   * Delete an item nobody has ordered; archive one that has been ordered, so
   * the admin still sees what past orders refer to.
   */
  async adminDeleteItem(itemId: string) {
    const used = await this.prisma.chadhavaOrderItem.count({ where: { itemId } });
    try {
      if (used > 0) {
        await this.prisma.chadhavaItem.update({ where: { id: itemId }, data: { archived: true } });
        return { ok: true as const, archived: true };
      }
      await this.prisma.chadhavaItem.delete({ where: { id: itemId } });
      return { ok: true as const, archived: false };
    } catch (error) {
      guardWrite(error, 'offering');
    }
  }

  async adminListOrders(filters: { status?: ChadhavaStatus; eventId?: string }) {
    const where: Prisma.ChadhavaOrderWhereInput = {};
    if (filters.status) where.status = filters.status;
    if (filters.eventId) where.eventId = filters.eventId;

    const [orders, summary] = await Promise.all([
      this.prisma.chadhavaOrder.findMany({
        where,
        include: chadhavaOrderInclude,
        orderBy: { createdAt: 'desc' },
        take: 500,
      }),
      chadhavaStats(this.prisma),
    ]);
    return { orders: orders.map(serializeChadhavaOrder), summary };
  }

  async adminUploadVideo(orderId: string, input: UploadVideoInput) {
    return this.attachVideo(orderId, input.videoUrl, input.thumbnailUrl ?? null);
  }

  async adminUploadVideoFile(orderId: string, file: Express.Multer.File) {
    await this.paidOrder(orderId);
    const videoUrl = await this.storage.savePublicFile(file.buffer, file.originalname);
    return this.attachVideo(orderId, videoUrl, null);
  }

  private async paidOrder(orderId: string) {
    const order = await this.prisma.chadhavaOrder.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundException('Chadhava order not found');
    if (!PAID_STATUSES.includes(order.status as ChadhavaStatus)) {
      throw new BadRequestException('A video can only be added to a paid chadhava');
    }
    return order;
  }

  /**
   * Attach (or replace) the proof video and complete the order. The customer
   * is told only the first time, so fixing a wrong upload does not re-notify.
   */
  private async attachVideo(orderId: string, videoUrl: string, thumbnailUrl: string | null) {
    const before = await this.paidOrder(orderId);
    const order = await this.prisma.chadhavaOrder.update({
      where: { id: orderId },
      data: {
        videoUrl,
        thumbnailUrl,
        status: ChadhavaStatus.COMPLETED,
        completedAt: before.completedAt ?? new Date(),
      },
      include: chadhavaOrderInclude,
    });
    // Replacing a locally stored video: remove the old file.
    if (before.videoUrl && before.videoUrl !== videoUrl) {
      void this.storage.deletePublicFile(before.videoUrl).catch(() => undefined);
    }
    if (before.status !== ChadhavaStatus.COMPLETED) this.notifyVideoReady(order);
    return serializeChadhavaOrder(order);
  }

  /* --------------------------- Notifications --------------------------- */

  private get webBase() {
    return (this.config.get<string>('WEB_BASE_URL') ?? 'http://localhost:3000').replace(/\/$/, '');
  }

  /** Not awaited by design: a mail failure must not fail a payment. */
  private async notifyConfirmed(orderId: string) {
    const order = await this.prisma.chadhavaOrder.findUnique({
      where: { id: orderId },
      include: chadhavaOrderInclude,
    });
    if (!order) return;
    void this.push.send(order.customerId, {
      en: {
        title: 'Chadhava booked',
        body: `${order.event.title} is booked. Reference ${order.reference}.`,
      },
      hi: {
        title: 'चढ़ावा बुक हो गया',
        body: `${order.event.titleHi || order.event.title} बुक हो गया है। संदर्भ ${order.reference}।`,
      },
      // The app has no chadhava screen yet; open the bookings tab meanwhile.
      url: '/bookings',
    });
    if (!order.contactEmail) return;
    void this.email.send({
      to: order.contactEmail,
      ...chadhavaConfirmation({
        reference: order.reference,
        devoteeName: order.devoteeName,
        eventTitle: order.event.title,
        templeName: order.event.temple?.name,
        scheduleLabel: order.event.scheduleLabel,
        items: order.items,
        amountInr: order.amountInr,
        gotra: order.gotra,
        accountUrl: `${this.webBase}/account/chadhava/${order.id}`,
      }),
    });
  }

  private notifyVideoReady(order: any) {
    void this.push.send(order.customerId, {
      en: {
        title: 'Your chadhava video is ready',
        body: `Watch your offering for ${order.event.title}.`,
      },
      hi: {
        title: 'आपके चढ़ावे का वीडियो तैयार है',
        body: `${order.event.titleHi || order.event.title} का वीडियो देखें।`,
      },
      // The app has no chadhava screen yet; open the bookings tab meanwhile.
      url: '/bookings',
    });
    if (!order.contactEmail) return;
    void this.email.send({
      to: order.contactEmail,
      ...chadhavaVideoReady({
        reference: order.reference,
        devoteeName: order.devoteeName,
        eventTitle: order.event.title,
        accountUrl: `${this.webBase}/account/chadhava/${order.id}`,
      }),
    });
  }
}

function guardWrite(error: any, label: string): never {
  if (error?.code === 'P2002') {
    throw new BadRequestException(`A ${label} with this slug already exists`);
  }
  if (error?.code === 'P2003') {
    throw new BadRequestException(`That ${label} refers to a temple that does not exist`);
  }
  if (error?.code === 'P2025') throw new NotFoundException(`${label} not found`);
  throw error;
}
