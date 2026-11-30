import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { KundliProfile as KundliProfileRow, Prisma } from '@prisma/client';
import {
  MAX_KUNDLI_PROFILES,
  type KundliProfile,
  type KundliProfileInput,
  type UpdateKundliProfileInput,
} from '@poozari/shared';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Birth profiles a customer saved. Birth details are personal data: every
 * query is scoped to the owner, and nothing here is logged.
 */
@Injectable()
export class KundliProfilesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string): Promise<KundliProfile[]> {
    const rows = await this.prisma.kundliProfile.findMany({
      where: { userId },
      orderBy: [{ isSelf: 'desc' }, { createdAt: 'asc' }],
    });
    return rows.map(toDto);
  }

  async create(userId: string, input: KundliProfileInput): Promise<KundliProfile> {
    const count = await this.prisma.kundliProfile.count({ where: { userId } });
    if (count >= MAX_KUNDLI_PROFILES) {
      throw new BadRequestException(`You can save up to ${MAX_KUNDLI_PROFILES} profiles. Delete one to add another.`);
    }
    const row = await this.prisma.$transaction(async (tx) => {
      // Only one profile can be "me".
      if (input.isSelf) await tx.kundliProfile.updateMany({ where: { userId }, data: { isSelf: false } });
      // Every field is present here: the create schema requires them all.
      return tx.kundliProfile.create({ data: { ...toData(input), userId } as Prisma.KundliProfileUncheckedCreateInput });
    });
    return toDto(row);
  }

  async update(userId: string, id: string, input: UpdateKundliProfileInput): Promise<KundliProfile> {
    await this.owned(userId, id);
    const row = await this.prisma.$transaction(async (tx) => {
      if (input.isSelf) await tx.kundliProfile.updateMany({ where: { userId, id: { not: id } }, data: { isSelf: false } });
      return tx.kundliProfile.update({ where: { id }, data: toData(input) });
    });
    return toDto(row);
  }

  async remove(userId: string, id: string) {
    await this.owned(userId, id);
    await this.prisma.kundliProfile.delete({ where: { id } });
    return { ok: true as const };
  }

  /** 404 rather than 403 for someone else's profile, so ids can't be probed. */
  private async owned(userId: string, id: string) {
    const row = await this.prisma.kundliProfile.findFirst({ where: { id, userId }, select: { id: true } });
    if (!row) throw new NotFoundException('Profile not found');
  }
}

function toData(input: UpdateKundliProfileInput) {
  return {
    label: input.label,
    name: input.name,
    gender: input.gender,
    birthDate: input.date,
    birthTime: input.time,
    placeName: input.placeName,
    lat: input.lat,
    lng: input.lng,
    tz: input.tz,
    isSelf: input.isSelf,
  };
}

function toDto(row: KundliProfileRow): KundliProfile {
  return {
    id: row.id,
    label: row.label,
    name: row.name,
    gender: row.gender,
    date: row.birthDate,
    time: row.birthTime,
    placeName: row.placeName,
    lat: row.lat,
    lng: row.lng,
    tz: row.tz,
    isSelf: row.isSelf,
    createdAt: row.createdAt.toISOString(),
  };
}
