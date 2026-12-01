import type { PickedPlace } from '@/components/astrology/place-picker';
import { defaultPlace, findPlace, isValidTimeZone } from '@poozari/shared';

type Search = Record<string, string | undefined>;

/**
 * The place a panchang page is for, from its query string: a listed city
 * (?place=slug), coordinates (?lat=&lng=&tz=, with an optional &name= to show
 * instead of the numbers), or the default city.
 */
export function placeFromSearch(search: Search, locale: string): { place: PickedPlace; api: { place?: string; lat?: number; lng?: number; tz?: string } } {
  const listed = findPlace(search.place);
  if (listed) {
    return {
      place: {
        slug: listed.slug,
        name: `${locale === 'hi' ? listed.nameHi : listed.name}, ${listed.region}`,
        lat: listed.lat,
        lng: listed.lng,
        tz: listed.tz,
      },
      api: { place: listed.slug },
    };
  }
  const lat = Number(search.lat);
  const lng = Number(search.lng);
  const tz = search.tz ?? '';
  if (search.lat && search.lng && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 && isValidTimeZone(tz)) {
    return {
      place: { name: placeName(search.name) ?? `${lat.toFixed(2)}, ${lng.toFixed(2)}`, lat, lng, tz },
      api: { lat, lng, tz },
    };
  }
  const d = defaultPlace();
  return {
    place: { slug: d.slug, name: `${locale === 'hi' ? d.nameHi : d.name}, ${d.region}`, lat: d.lat, lng: d.lng, tz: d.tz },
    api: { place: d.slug },
  };
}

/** A display name from the URL: plain text, trimmed and capped. */
function placeName(raw: string | undefined): string | undefined {
  const name = raw?.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 120);
  return name || undefined;
}

/** Query string that keeps the current place, for links between views. */
export function placeQuery(place: PickedPlace): string {
  return place.slug
    ? `place=${encodeURIComponent(place.slug)}`
    : `lat=${place.lat}&lng=${place.lng}&tz=${encodeURIComponent(place.tz)}&name=${encodeURIComponent(place.name)}`;
}
