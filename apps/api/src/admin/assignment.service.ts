import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AssignmentMode, AssignmentStatus, BookingStatus, PaymentStatus } from '@poozari/shared';
import { bookingInclude, serializeBooking } from '../bookings/booking.serializer';
import { PanditsService } from '../pandits/pandits.service';
import { PrismaService } from '../prisma/prisma.service';
import { PushService } from '../push/push.service';

@Injectable()
export class AssignmentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly pandits: PanditsService,
    private readonly push: PushService,
  ) {}

  /**
   * A pandit may only be (re)assigned once the devotee has actually paid:
   * the booking must be PAID (first assignment) or ASSIGNED (reassignment)
   * and its payment captured.
   */
  private assertPaid(booking: {
    status: string;
    payment: { status: string } | null;
  }) {
    const statusOk =
      booking.status === BookingStatus.PAID || booking.status === BookingStatus.ASSIGNED;
    if (!statusOk || booking.payment?.status !== PaymentStatus.PAID) {
      throw new BadRequestException('Payment pending — cannot assign pandit');
    }
  }

  /** Attempt area-based automatic assignment. Returns the booking regardless. */
  async autoAssign(bookingId: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { puja: true, payment: true },
    });
    if (!booking) throw new NotFoundException('Booking not found');
    this.assertPaid(booking);

    const match = await this.pandits.findBestMatch({
      pincode: booking.pincode,
      city: booking.city,
      cityId: booking.puja.cityId,
      pujaTitle: booking.puja.title,
    });

    if (!match) {
      // No fit — leave in PAID state for the Super Admin's manual queue.
      return this.getBooking(bookingId);
    }
    return this.applyAssignment(bookingId, match.id, AssignmentMode.AUTO);
  }

  /** Super Admin manual (re)assignment. */
  async manualAssign(bookingId: string, panditId: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { payment: true },
    });
    if (!booking) throw new NotFoundException('Booking not found');
    this.assertPaid(booking);
    const pandit = await this.prisma.panditProfile.findUnique({ where: { id: panditId } });
    if (!pandit) throw new BadRequestException('Pandit not found');
    if (!pandit.isActive) throw new BadRequestException('This pandit profile is deactivated');
    if (!pandit.isAvailable) throw new BadRequestException('This pandit is currently offline');
    return this.applyAssignment(bookingId, panditId, AssignmentMode.MANUAL);
  }

  private async applyAssignment(bookingId: string, panditId: string, mode: AssignmentMode) {
    await this.prisma.assignment.upsert({
      where: { bookingId },
      update: { panditId, mode, status: AssignmentStatus.ASSIGNED },
      create: { bookingId, panditId, mode, status: AssignmentStatus.ASSIGNED },
    });
    await this.prisma.booking.update({
      where: { id: bookingId },
      data: { status: BookingStatus.ASSIGNED },
    });
    void this.notifyPandit(bookingId, panditId);
    return this.getBooking(bookingId);
  }

  /** Not awaited by the caller: a failed lookup must not undo the assignment. */
  private async notifyPandit(bookingId: string, panditId: string) {
    try {
      const [pandit, booking] = await Promise.all([
        this.prisma.panditProfile.findUnique({ where: { id: panditId }, select: { userId: true } }),
        this.prisma.booking.findUnique({
          where: { id: bookingId },
          select: { puja: { select: { title: true, titleHi: true } } },
        }),
      ]);
      if (!pandit || !booking) return;
      await this.push.send(pandit.userId, {
        en: { title: 'New booking assigned', body: `${booking.puja.title}: please review and accept it.` },
        hi: {
          title: 'नई बुकिंग मिली है',
          body: `${booking.puja.titleHi || booking.puja.title}: कृपया देखकर स्वीकार करें।`,
        },
        url: '/pandit',
      });
    } catch {
      // Best effort, like the push itself.
    }
  }

  private async getBooking(bookingId: string) {
    const booking = await this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: bookingInclude,
    });
    return serializeBooking(booking);
  }
}
