'use client';

import { FormError } from '@/components/form-kit';
import { Link } from '@/i18n/navigation';
import { astroLang, dayFromIso } from '@/lib/astro';
import { api } from '@/lib/client';
import type { BirthInput, DoshaResult, Kundli } from '@poozari/shared';
import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { BirthFields, draftFromProfile, emptyBirth, toBirthInput, useKundliProfiles } from './birth-fields';
import { KundliChart } from './kundli-chart';
import { SampleNote } from './sample-note';

/** Puja search terms for each dosha's remedy. */
const REMEDY_QUERY = { mangal: 'mangal', kaalSarp: 'kaal sarp', sadeSati: 'shani' } as const;

export function KundliTool() {
  const t = useTranslations('astrology.kundli');
  const tb = useTranslations('astrology.birth');
  const tc = useTranslations('astrology.common');
  const locale = useLocale();
  const lang = astroLang(locale);
  const search = useSearchParams();
  const { profiles, isCustomer, reload } = useKundliProfiles();
  const [draft, setDraft] = useState(emptyBirth);
  const [birth, setBirth] = useState<BirthInput | null>(null);
  const [kundli, setKundli] = useState<Kundli | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const results = useRef<HTMLDivElement>(null);
  const opened = useRef(false);

  const run = async (input: BirthInput) => {
    setLoading(true);
    setError('');
    try {
      const k = await api.kundli(input, lang);
      setBirth(input);
      setKundli(k);
      requestAnimationFrame(() => results.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    } catch (e) {
      setError((e as Error).message || tc('error'));
    } finally {
      setLoading(false);
    }
  };

  // "Open kundli" from the saved-profiles page arrives as ?profile=<id>.
  useEffect(() => {
    const id = search.get('profile');
    if (opened.current || !id || !profiles.length) return;
    const p = profiles.find((x) => x.id === id);
    if (!p) return;
    opened.current = true;
    const d = draftFromProfile(p);
    setDraft(d);
    const input = toBirthInput(d);
    if (input) void run(input);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profiles, search]);

  // Language switch: recompute in the new language for the same birth.
  useEffect(() => {
    if (birth && kundli && kundli.lang !== lang) void run(birth);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const input = toBirthInput(draft);
    if (!input) {
      setError(tb('placeRequired'));
      return;
    }
    void run(input);
  };

  return (
    <div className="space-y-8">
      <form onSubmit={submit} className="card mx-auto max-w-3xl space-y-5 bg-white p-6 sm:p-8">
        <BirthFields value={draft} onChange={setDraft} profiles={profiles} />
        <FormError message={error} />
        <button type="submit" className="btn-primary w-full" disabled={loading}>
          {loading ? tc('loading') : t('submit')}
        </button>
        <p className="text-center text-xs text-muted-foreground">{t('privacy')}</p>
      </form>

      {kundli && birth ? (
        <div ref={results} className="scroll-mt-24 space-y-6">
          <SampleNote source={kundli.source} />
          <Overview k={kundli} />
          <div className="grid gap-6 lg:grid-cols-2">
            <Section title={t('charts')}>
              <KundliChart birth={birth} lang={lang} />
            </Section>
            <Section title={t('planets')}>
              <Planets k={kundli} />
            </Section>
          </div>
          <Section title={t('doshas')}>
            <div className="grid gap-4 md:grid-cols-3">
              <Dosha title={t('mangal')} d={kundli.mangalDosha} query={REMEDY_QUERY.mangal} />
              <Dosha title={t('kaalSarp')} d={kundli.kaalSarpDosha} query={REMEDY_QUERY.kaalSarp} />
              <Dosha title={t('sadeSati')} d={kundli.sadeSati} query={REMEDY_QUERY.sadeSati} />
            </div>
          </Section>
          <Section title={t('dasha')}>
            <Dashas k={kundli} />
          </Section>
          {kundli.nakshatraProfile ? (
            <Section title={t('nakshatraProfile')}>
              <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {(['deity', 'ganam', 'symbol', 'animalSign', 'nadi', 'color', 'bestDirection', 'syllables', 'birthStone', 'planet'] as const).map((key) =>
                  kundli.nakshatraProfile?.[key] ? (
                    <div key={key} className="rounded-2xl bg-accent-soft p-3">
                      <dt className="text-3xs font-bold uppercase tracking-wider text-muted-foreground">{t(`profile.${key}`)}</dt>
                      <dd className="mt-1 text-sm font-semibold">{kundli.nakshatraProfile[key]}</dd>
                    </div>
                  ) : null,
                )}
              </dl>
            </Section>
          ) : null}
          {kundli.yogas.some((g) => g.yogas.some((y) => y.present)) ? (
            <Section title={t('yogas')}>
              <ul className="grid gap-3 md:grid-cols-2">
                {kundli.yogas.flatMap((g) =>
                  g.yogas
                    .filter((y) => y.present)
                    .map((y) => (
                      <li key={`${g.name}-${y.name}`} className="rounded-2xl bg-accent-soft p-4">
                        <p className="font-bold">{y.name}</p>
                        <p className="mt-1 text-sm text-muted-foreground">{y.description}</p>
                      </li>
                    )),
                )}
              </ul>
            </Section>
          ) : null}
          <SaveProfile birth={birth} isCustomer={isCustomer} onSaved={reload} />
        </div>
      ) : null}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card bg-white p-6">
      <h2 className="mb-4 font-display text-base font-bold uppercase tracking-wider text-accent">{title}</h2>
      {children}
    </section>
  );
}

function Overview({ k }: { k: Kundli }) {
  const t = useTranslations('astrology.kundli');
  const items = [
    { label: t('ascendant'), value: k.ascendant ? `${k.ascendant.sign} ${k.ascendant.degree.toFixed(2)}°` : '—' },
    { label: t('moonSign'), value: k.moonSign || '—' },
    { label: t('sunSign'), value: k.sunSign || '—' },
    {
      label: t('nakshatra'),
      value: k.nakshatra.name,
      sub: [t('pada', { pada: k.nakshatra.pada }), k.nakshatra.lord ? t('lord', { lord: k.nakshatra.lord }) : ''].filter(Boolean).join(' · '),
    },
    ...(k.zodiac ? [{ label: t('zodiac'), value: k.zodiac }] : []),
  ];
  return (
    <section aria-label={t('overview')} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      {items.map((i) => (
        <div key={i.label} className="elevated-card bg-white p-5">
          <p className="text-3xs font-bold uppercase tracking-wider text-muted-foreground">{i.label}</p>
          <p className="mt-1 font-display text-xl font-black text-foreground">{i.value}</p>
          {'sub' in i && i.sub ? <p className="mt-0.5 text-xs text-muted-foreground">{i.sub}</p> : null}
        </div>
      ))}
    </section>
  );
}

function Planets({ k }: { k: Kundli }) {
  const t = useTranslations('astrology.kundli');
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-3xs uppercase tracking-wider text-muted-foreground">
            <th className="py-2 pr-3">{t('planet')}</th>
            <th className="py-2 pr-3">{t('sign')}</th>
            <th className="py-2 pr-3">{t('degree')}</th>
            <th className="py-2 pr-3">{t('nakshatra')}</th>
            <th className="py-2">{t('house')}</th>
          </tr>
        </thead>
        <tbody className="divide-y" style={{ borderColor: 'hsl(var(--border) / 0.4)' }}>
          {k.planets.map((p) => (
            <tr key={p.id}>
              <td className="py-2 pr-3 font-semibold">
                {p.name}
                {p.retrograde ? (
                  <abbr title={t('retroTitle')} className="ml-1 text-xs text-accent no-underline">
                    ({t('retro')})
                  </abbr>
                ) : null}
              </td>
              <td className="py-2 pr-3">{p.sign}</td>
              <td className="py-2 pr-3 tabular-nums">{p.degree.toFixed(2)}°</td>
              <td className="py-2 pr-3">
                {p.nakshatra} <span className="text-xs text-muted-foreground">{p.nakshatraPada}</span>
              </td>
              <td className="py-2 tabular-nums">{p.house ?? '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Dosha({ title, d, query }: { title: string; d: DoshaResult | null; query: string }) {
  const t = useTranslations('astrology.kundli');
  if (!d) return null;
  return (
    <div className={`rounded-2xl border p-4 ${d.present ? 'border-amber-300 bg-amber-50' : 'border-green-200 bg-green-50'}`}>
      <p className="flex items-center justify-between gap-2">
        <span className="font-bold">{title}</span>
        <span className={`rounded-full px-2.5 py-0.5 text-3xs font-bold uppercase tracking-wider ${d.present ? 'bg-amber-200 text-amber-900' : 'bg-green-200 text-green-900'}`}>
          {d.present ? t('present') : t('absent')}
          {d.present && d.type ? ` · ${d.type}` : ''}
        </span>
      </p>
      {d.description ? <p className="mt-2 text-sm text-muted-foreground">{d.description}</p> : null}
      {d.exceptions.length ? (
        <>
          <p className="mt-3 text-3xs font-bold uppercase tracking-wider">{t('exceptions')}</p>
          <ul className="mt-1 list-disc pl-5 text-sm text-muted-foreground">
            {d.exceptions.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </>
      ) : null}
      {d.remedies.length ? (
        <>
          <p className="mt-3 text-3xs font-bold uppercase tracking-wider">{t('remedies')}</p>
          <ul className="mt-1 list-disc pl-5 text-sm text-muted-foreground">
            {d.remedies.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </>
      ) : null}
      {d.present ? (
        <Link href={`/puja?q=${encodeURIComponent(query)}`} className="btn-primary mt-4 inline-flex">
          {t('remedyCta')}
        </Link>
      ) : null}
    </div>
  );
}

function Dashas({ k }: { k: Kundli }) {
  const t = useTranslations('astrology.kundli');
  const locale = useLocale();
  const now = Date.now();
  const isNow = (p: { start: string; end: string }) => new Date(p.start).getTime() <= now && now < new Date(p.end).getTime();
  return (
    <div className="space-y-2">
      {k.dashaBalance ? (
        <p className="mb-3 text-sm text-muted-foreground">
          {t('dashaBalance', { planet: k.dashaBalance.planet, duration: k.dashaBalance.duration })}
        </p>
      ) : null}
      {k.dashas.map((d) => (
        <details key={d.start} open={isNow(d)} className={`rounded-2xl border p-3 ${isNow(d) ? 'border-accent bg-accent-soft' : ''}`} style={isNow(d) ? undefined : { borderColor: 'hsl(var(--border) / 0.5)' }}>
          <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2">
            <span className="font-bold">
              {d.planet}
              {isNow(d) ? <span className="ml-2 rounded-full bg-accent px-2 py-0.5 text-3xs font-bold uppercase text-white">{t('current')}</span> : null}
            </span>
            <span className="text-xs tabular-nums text-muted-foreground">
              {dayFromIso(d.start, locale)} – {dayFromIso(d.end, locale)}
            </span>
          </summary>
          {d.antardashas.length ? (
            <ul className="mt-3 grid gap-1 sm:grid-cols-2 lg:grid-cols-3" aria-label={t('showAntardasha')}>
              {d.antardashas.map((a) => (
                <li key={a.start} className={`flex justify-between gap-2 rounded-xl px-3 py-1.5 text-xs ${isNow(a) ? 'bg-white font-bold' : ''}`}>
                  <span>
                    {d.planet} / {a.planet}
                  </span>
                  <span className="tabular-nums text-muted-foreground">{dayFromIso(a.end, locale)}</span>
                </li>
              ))}
            </ul>
          ) : null}
        </details>
      ))}
    </div>
  );
}

function SaveProfile({ birth, isCustomer, onSaved }: { birth: BirthInput; isCustomer: boolean; onSaved: () => void }) {
  const t = useTranslations('astrology.kundli');
  const [label, setLabel] = useState(birth.name || t('saveLabelDefault'));
  const [isSelf, setIsSelf] = useState(false);
  const [state, setState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [error, setError] = useState('');

  useEffect(() => {
    setState('idle');
    setLabel(birth.name || t('saveLabelDefault'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [birth]);

  if (!isCustomer) {
    return (
      <div className="card flex flex-wrap items-center justify-between gap-3 bg-accent-soft p-5">
        <p className="text-sm font-semibold">{t('save')}</p>
        <Link href="/login?next=/kundli" className="btn-outline">
          {t('loginToSave')}
        </Link>
      </div>
    );
  }
  if (state === 'saved') {
    return (
      <p role="status" className="card bg-green-50 p-5 text-sm font-semibold text-green-800">
        {t('saved')} · <Link href="/account/kundlis" className="underline">→</Link>
      </p>
    );
  }
  return (
    <form
      className="card flex flex-wrap items-end gap-4 bg-accent-soft p-5"
      onSubmit={async (e) => {
        e.preventDefault();
        setState('saving');
        setError('');
        try {
          await api.createKundliProfile({
            label: label.trim() || t('saveLabelDefault'),
            name: birth.name || label.trim() || t('saveLabelDefault'),
            gender: birth.gender,
            date: birth.date,
            time: birth.time,
            placeName: birth.placeName,
            lat: birth.lat,
            lng: birth.lng,
            tz: birth.tz,
            isSelf,
          });
          setState('saved');
          onSaved();
        } catch (err) {
          setError((err as Error).message);
          setState('idle');
        }
      }}
    >
      <div className="min-w-[200px] flex-1">
        <label className="label" htmlFor="kundli-save-label">{t('saveLabel')}</label>
        <input id="kundli-save-label" className="input" maxLength={60} value={label} onChange={(e) => setLabel(e.target.value)} />
      </div>
      <label className="flex items-center gap-2 pb-3 text-sm font-semibold">
        <input type="checkbox" checked={isSelf} onChange={(e) => setIsSelf(e.target.checked)} />
        {t('isSelf')}
      </label>
      <button type="submit" className="btn-primary" disabled={state === 'saving'}>
        {t('saveButton')}
      </button>
      {error ? <p role="alert" className="w-full text-sm font-semibold text-red-700">{error}</p> : null}
    </form>
  );
}
