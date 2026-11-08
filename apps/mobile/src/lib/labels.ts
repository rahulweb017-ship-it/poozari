import { PujaLocationType } from '@poozari/shared';
import type { IconName } from '@/components/ui';
import { dateLocale, t } from './i18n';

/** Puja place label in the current language. */
export function locationLabel(type: PujaLocationType) {
  return t(`common.location.${type}`);
}

export const LOCATION_ICONS: Record<PujaLocationType, IconName> = {
  [PujaLocationType.HOME]: 'home',
  [PujaLocationType.TEMPLE]: 'business',
  [PujaLocationType.TEERTH]: 'water',
  [PujaLocationType.DIGITAL]: 'videocam',
};

export function formatDate(iso?: string | null) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDateTime(iso?: string | null) {
  if (!iso) return '';
  return new Date(iso).toLocaleString(dateLocale(), {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

/** "in 2h 15m", "in 3 days", or "" once the time has passed. */
export function timeUntil(iso: string, now = Date.now()) {
  const ms = new Date(iso).getTime() - now;
  if (ms <= 0) return '';
  const mins = Math.round(ms / 60000);
  if (mins < 60) return t('common.time.inMinutes', { n: mins });
  const hours = Math.floor(mins / 60);
  if (hours < 24) return t('common.time.inHours', { h: hours, m: mins % 60 });
  const days = Math.round(hours / 24);
  return days === 1 ? t('common.time.inDay') : t('common.time.inDays', { n: days });
}

export function greeting(date = new Date()) {
  const h = date.getHours();
  if (h < 12) return t('common.greeting.morning');
  if (h < 17) return t('common.greeting.day');
  return t('common.greeting.evening');
}
