import { Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AstrologyController, KundliProfilesController } from './astrology.controller';
import { ASTROLOGY_PROVIDER, type AstrologyProvider } from './astrology.provider';
import { AstrologyService } from './astrology.service';
import { KundliProfilesService } from './kundli-profiles.service';
import { PlacesService } from './places.service';
import { MockAstrologyProvider } from './mock.provider';
import { ProkeralaProvider } from './prokerala.provider';
import { AstrologyRateLimitGuard } from './rate-limit.guard';

/**
 * Picks the astrology provider:
 *   ASTROLOGY_PROVIDER=prokerala  PROKERALA_CLIENT_ID, PROKERALA_CLIENT_SECRET
 *   ASTROLOGY_PROVIDER=mock       sample data, never for production
 * Unset: Prokerala when its keys are present, otherwise the mock.
 */
function createProvider(config: ConfigService): AstrologyProvider {
  const logger = new Logger('AstrologyModule');
  const chosen = (config.get<string>('ASTROLOGY_PROVIDER') ?? '').toLowerCase();
  const id = config.get<string>('PROKERALA_CLIENT_ID');
  const secret = config.get<string>('PROKERALA_CLIENT_SECRET');

  if (chosen !== 'mock' && id && secret) return new ProkeralaProvider(id, secret);
  if (chosen === 'prokerala') {
    logger.error('ASTROLOGY_PROVIDER=prokerala but PROKERALA_CLIENT_ID/SECRET are missing; using sample data');
  } else if (chosen !== 'mock') {
    logger.warn('No astrology provider keys; panchang, kundli and rashifal will show sample data');
  }
  return new MockAstrologyProvider();
}

@Module({
  controllers: [AstrologyController, KundliProfilesController],
  providers: [
    AstrologyService,
    KundliProfilesService,
    PlacesService,
    AstrologyRateLimitGuard,
    { provide: ASTROLOGY_PROVIDER, inject: [ConfigService], useFactory: createProvider },
  ],
})
export class AstrologyModule {}
