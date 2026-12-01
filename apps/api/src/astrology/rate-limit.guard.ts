import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

export type RateBucket = 'compute' | 'lookup' | 'search';
const RATE_BUCKET_KEY = 'astrologyRateBucket';

/**
 * Caps how often one client may hit a public astrology endpoint. Each miss
 * of the cache costs a paid provider call, so a free page must not be a free
 * proxy.
 *
 * - compute: kundli, charts and matching (birth data is rarely repeated, so
 *   most calls reach the provider). Default 30 a minute.
 * - lookup: panchang and rashifal (mostly served from cache). Default 120.
 * - search: the place picker, one call per pause in typing, answered from our
 *   own database. Default 300.
 */
export const RateLimit = (bucket: RateBucket) => SetMetadata(RATE_BUCKET_KEY, bucket);

const WINDOW_MS = 60_000;

@Injectable()
export class AstrologyRateLimitGuard implements CanActivate {
  /** bucket:ip → request times inside the current window. */
  private readonly hits = new Map<string, number[]>();
  private readonly limits: Record<RateBucket, number>;
  private lastSweep = Date.now();

  constructor(
    private readonly reflector: Reflector,
    config: ConfigService,
  ) {
    this.limits = {
      compute: Number(config.get('ASTROLOGY_COMPUTE_PER_MINUTE') ?? 30),
      lookup: Number(config.get('ASTROLOGY_LOOKUP_PER_MINUTE') ?? 120),
      search: Number(config.get('ASTROLOGY_SEARCH_PER_MINUTE') ?? 300),
    };
  }

  canActivate(context: ExecutionContext): boolean {
    const bucket = this.reflector.getAllAndOverride<RateBucket | undefined>(RATE_BUCKET_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!bucket) return true;

    const req = context.switchToHttp().getRequest<Request>();
    // req.ip is the socket address unless Express "trust proxy" is set; behind
    // a load balancer, set it so each visitor gets their own allowance.
    const key = `${bucket}:${req.ip ?? 'unknown'}`;
    const now = Date.now();
    const recent = (this.hits.get(key) ?? []).filter((t) => now - t < WINDOW_MS);
    if (recent.length >= this.limits[bucket]) {
      const retryAfter = Math.ceil((WINDOW_MS - (now - recent[0])) / 1000);
      const res = context.switchToHttp().getResponse();
      res.setHeader?.('Retry-After', String(retryAfter));
      throw new HttpException(
        'Too many requests. Please wait a minute and try again.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    recent.push(now);
    this.hits.set(key, recent);
    this.sweep(now);
    return true;
  }

  /** Forget idle clients so the map doesn't grow without bound. */
  private sweep(now: number) {
    if (now - this.lastSweep < WINDOW_MS) return;
    this.lastSweep = now;
    for (const [key, times] of this.hits) {
      if (!times.some((t) => now - t < WINDOW_MS)) this.hits.delete(key);
    }
  }
}
