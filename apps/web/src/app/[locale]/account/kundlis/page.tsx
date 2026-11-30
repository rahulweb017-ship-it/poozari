'use client';

import { BirthFields, draftFromProfile, toBirthInput, type BirthDraft } from '@/components/astrology/birth-fields';
import { CustomerPanelNav } from '@/components/customer-panel-nav';
import { FormError } from '@/components/form-kit';
import { Link, useRouter } from '@/i18n/navigation';
import { useAuth } from '@/lib/auth';
import { api } from '@/lib/client';
import { MAX_KUNDLI_PROFILES, UserRole, type KundliProfile } from '@poozari/shared';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';

export default function KundliProfilesPage() {
  const t = useTranslations('astrology.profiles');
  const locale = useLocale();
  const { user, ready } = useAuth();
  const router = useRouter();
  const [profiles, setProfiles] = useState<KundliProfile[] | null>(null);
  const [editing, setEditing] = useState<string | null>(null);

  useEffect(() => {
    if (ready && !user) router.replace('/login?next=/account/kundlis');
    else if (ready && user?.role !== UserRole.CUSTOMER) router.replace('/');
  }, [ready, user, router]);

  const load = () => api.myKundliProfiles().then(setProfiles).catch(() => setProfiles([]));
  useEffect(() => {
    if (user?.role === UserRole.CUSTOMER) void load();
  }, [user]);

  if (!ready || !user || user.role !== UserRole.CUSTOMER) return null;

  const remove = async (p: KundliProfile) => {
    if (!window.confirm(t('confirmDelete', { label: p.label }))) return;
    await api.deleteKundliProfile(p.id);
    await load();
  };

  return (
    <main className="app-container py-8 sm:py-12">
      <CustomerPanelNav />
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-black uppercase tracking-wider text-accent">{t('title')}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{t('lead')}</p>
        </div>
        {profiles && profiles.length < MAX_KUNDLI_PROFILES ? (
          <Link href="/kundli" className="btn-primary">
            {t('add')}
          </Link>
        ) : null}
      </div>

      {profiles === null ? (
        <div className="mt-8 space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="card h-24 animate-pulse bg-white" />
          ))}
        </div>
      ) : profiles.length === 0 ? (
        <div className="card mt-8 bg-white p-12 text-center">
          <div className="text-5xl" aria-hidden="true">🪐</div>
          <h2 className="mt-4 font-display text-lg font-bold text-foreground">{t('empty')}</h2>
          <Link href="/kundli" className="btn-primary mt-6 inline-flex">
            {t('makeOne')}
          </Link>
        </div>
      ) : (
        <ul className="mt-8 space-y-4">
          {profiles.map((p) =>
            editing === p.id ? (
              <li key={p.id}>
                <EditProfile
                  profile={p}
                  onCancel={() => setEditing(null)}
                  onSaved={async () => {
                    setEditing(null);
                    await load();
                  }}
                />
              </li>
            ) : (
              <li key={p.id} className="card flex flex-wrap items-center gap-4 bg-white p-5">
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-display text-base font-bold">
                    {p.label}
                    {p.isSelf ? <span className="rounded-full bg-accent px-2 py-0.5 text-3xs font-bold uppercase text-white">{t('me')}</span> : null}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {p.name} · {new Date(`${p.date}T00:00:00Z`).toLocaleDateString(locale === 'hi' ? 'hi-IN' : 'en-IN', { timeZone: 'UTC', dateStyle: 'medium' })}, {p.time} ·{' '}
                    {p.placeName}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link href={`/kundli?profile=${p.id}`} className="btn-primary">
                    {t('openKundli')}
                  </Link>
                  <button type="button" className="btn-outline" onClick={() => setEditing(p.id)}>
                    {t('edit')}
                  </button>
                  <button type="button" className="btn-outline text-red-700" onClick={() => void remove(p)}>
                    {t('delete')}
                  </button>
                </div>
              </li>
            ),
          )}
        </ul>
      )}
      {profiles && profiles.length >= MAX_KUNDLI_PROFILES ? (
        <p className="mt-4 text-xs text-muted-foreground">{t('limit', { max: MAX_KUNDLI_PROFILES })}</p>
      ) : null}
    </main>
  );
}

function EditProfile({ profile, onCancel, onSaved }: { profile: KundliProfile; onCancel: () => void; onSaved: () => void }) {
  const t = useTranslations('astrology.profiles');
  const tk = useTranslations('astrology.kundli');
  const tb = useTranslations('astrology.birth');
  const [draft, setDraft] = useState<BirthDraft>(() => draftFromProfile(profile));
  const [label, setLabel] = useState(profile.label);
  const [isSelf, setIsSelf] = useState(profile.isSelf);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  return (
    <form
      className="card space-y-4 bg-white p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        const birth = toBirthInput(draft);
        if (!birth) {
          setError(tb('placeRequired'));
          return;
        }
        setSaving(true);
        setError('');
        try {
          await api.updateKundliProfile(profile.id, {
            label: label.trim() || profile.label,
            name: birth.name || profile.name,
            gender: birth.gender,
            date: birth.date,
            time: birth.time,
            placeName: birth.placeName,
            lat: birth.lat,
            lng: birth.lng,
            tz: birth.tz,
            isSelf,
          });
          onSaved();
        } catch (err) {
          setError((err as Error).message);
        } finally {
          setSaving(false);
        }
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor={`label-${profile.id}`}>{tk('saveLabel')}</label>
          <input id={`label-${profile.id}`} className="input" maxLength={60} value={label} onChange={(e) => setLabel(e.target.value)} />
        </div>
        <label className="flex items-center gap-2 self-end pb-3 text-sm font-semibold">
          <input type="checkbox" checked={isSelf} onChange={(e) => setIsSelf(e.target.checked)} />
          {tk('isSelf')}
        </label>
      </div>
      <BirthFields value={draft} onChange={setDraft} />
      <FormError message={error} />
      <div className="flex gap-2">
        <button type="submit" className="btn-primary" disabled={saving}>
          {t('save')}
        </button>
        <button type="button" className="btn-outline" onClick={onCancel}>
          {t('cancel')}
        </button>
      </div>
    </form>
  );
}
