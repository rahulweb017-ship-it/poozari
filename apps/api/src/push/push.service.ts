import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

export type PushText = { title: string; body: string };

export interface PushMessage {
  en: PushText;
  hi: PushText;
  /** In-app path opened when the notification is tapped. */
  url: string;
}

/**
 * Sends push notifications through Expo's push service.
 *
 * `send` never throws, so a notification can't fail the payment or upload that
 * triggered it. Tokens Expo reports as dead on sending are removed. Expo can also
 * report them later in delivery receipts, which aren't checked: a dead token left
 * behind only costs one wasted message each time.
 *
 * Messages show on a lock screen, so keep names and sankalp details out of them.
 */
@Injectable()
export class PushService {
  private readonly logger = new Logger(PushService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async send(userId: string, message: PushMessage): Promise<void> {
    try {
      const devices = await this.prisma.deviceToken.findMany({ where: { userId } });
      if (!devices.length) return;

      const accessToken = this.config.get<string>('EXPO_ACCESS_TOKEN');
      const res = await fetch(this.config.get<string>('EXPO_PUSH_URL') ?? EXPO_PUSH_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
        body: JSON.stringify(
          devices.map((d) => ({
            to: d.token,
            sound: 'default',
            ...(d.lang === 'hi' ? message.hi : message.en),
            data: { url: message.url },
          })),
        ),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        this.logger.warn(`Expo push answered ${res.status}`);
        return;
      }

      // Tickets come back in the order the messages were sent.
      const { data: tickets } = (await res.json()) as {
        data?: { status: string; details?: { error?: string } }[];
      };
      const dead = devices.filter((_, i) => tickets?.[i]?.details?.error === 'DeviceNotRegistered');
      if (dead.length) {
        await this.prisma.deviceToken.deleteMany({
          where: { token: { in: dead.map((d) => d.token) } },
        });
      }
    } catch (error) {
      this.logger.warn(`Push failed: ${(error as Error).message}`);
    }
  }
}
