'use client';

import { useAuth } from '@/lib/auth';
import { api } from '@/lib/client';
import { UserRole, type BirthInput, type KundliProfile } from '@poozari/shared';
import { useTranslations } from 'next-intl';
import { useEffect, useId, useState } from 'react';
import { PlacePicker, type PickedPlace } from './place-picker';

export interface BirthDraft {
  name: string;
  gender: NonNullable<BirthInput['gender']>;
  date: string;
  time: string;
  place: PickedPlace | null;
}

export const emptyBirth = (): BirthDraft => ({ name: '', gender: 'UNSPECIFIED', date: '', time: '', place: null });

export function draftFromProfile(p: KundliProfile): BirthDraft {
  return {
    name: p.name,
    gender: p.gender ?? 'UNSPECIFIED',
    date: p.date,
    time: p.time,
    place: { name: p.placeName, lat: p.lat, lng: p.lng, tz: p.tz },
  };
}

/** The request body for a complete draft, or null when something is missing. */
export function toBirthInput(d: BirthDraft): BirthInput | null {
  if (!d.date || !d.time || !d.place) return null;
  return {
    name: d.name.trim() || undefined,
    gender: d.gender,
    date: d.date,
    time: d.time,
    placeName: d.place.name,
    lat: d.place.lat,
    lng: d.place.lng,
    tz: d.place.tz,
  };
}

/** A signed-in customer's saved profiles; empty for everyone else. */
export function useKundliProfiles() {
  const { user, ready } = useAuth();
  const [profiles, setProfiles] = useState<KundliProfile[]>([]);
  const isCustomer = ready && user?.role === UserRole.CUSTOMER;
  useEffect(() => {
    if (!isCustomer) return;
    api.myKundliProfiles().then(setProfiles).catch(() => setProfiles([]));
  }, [isCustomer]);
  return { profiles, isCustomer, reload: () => api.myKundliProfiles().then(setProfiles) };
}

/** Name, gender, date, time and place of birth, plus a saved-profile shortcut. */
export function BirthFields({
  value,
  onChange,
  profiles,
}: {
  value: BirthDraft;
  onChange: (next: BirthDraft) => void;
  profiles?: KundliProfile[];
}) {
  const t = useTranslations('astrology.birth');
  const id = useId();
  const set = <K extends keyof BirthDraft>(key: K, v: BirthDraft[K]) => onChange({ ...value, [key]: v });

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {profiles?.length ? (
        <div className="sm:col-span-2">
          <label className="label" htmlFor={`${id}-profile`}>{t('fromProfile')}</label>
          <select
            id={`${id}-profile`}
            className="input"
            defaultValue=""
            onChange={(e) => {
              const p = profiles.find((x) => x.id === e.target.value);
              if (p) onChange(draftFromProfile(p));
            }}
          >
            <option value="">{t('chooseProfile')}</option>
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label} · {p.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}
      <div>
        <label className="label" htmlFor={`${id}-name`}>{t('name')}</label>
        <input id={`${id}-name`} className="input" maxLength={80} value={value.name} onChange={(e) => set('name', e.target.value)} />
      </div>
      <div>
        <label className="label" htmlFor={`${id}-gender`}>{t('gender')}</label>
        <select id={`${id}-gender`} className="input" value={value.gender} onChange={(e) => set('gender', e.target.value as BirthDraft['gender'])}>
          {(['MALE', 'FEMALE', 'OTHER', 'UNSPECIFIED'] as const).map((g) => (
            <option key={g} value={g}>
              {t(`genders.${g}`)}
            </option>
          ))}
        </select>
      </div>
      <div>
        <label className="label" htmlFor={`${id}-date`}>
          {t('date')}
          <span className="ml-0.5 text-accent">*</span>
        </label>
        <input
          id={`${id}-date`}
          type="date"
          required
          min="1900-01-01"
          max="2100-12-31"
          className="input"
          value={value.date}
          onChange={(e) => set('date', e.target.value)}
        />
      </div>
      <div>
        <label className="label" htmlFor={`${id}-time`}>
          {t('time')}
          <span className="ml-0.5 text-accent">*</span>
        </label>
        <input id={`${id}-time`} type="time" required className="input" value={value.time} onChange={(e) => set('time', e.target.value)} />
        <p className="mt-1.5 text-3xs font-semibold uppercase tracking-wider text-muted-foreground">{t('timeHint')}</p>
      </div>
      <div className="sm:col-span-2">
        <PlacePicker label={t('place')} required value={value.place} onChange={(p) => set('place', p)} />
      </div>
    </div>
  );
}
