'use client';

import { FormError } from '@/components/form-kit';
import { Link } from '@/i18n/navigation';
import { astroLang } from '@/lib/astro';
import { api } from '@/lib/client';
import type { KundliMatch, MatchPerson } from '@poozari/shared';
import { useLocale, useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { BirthFields, emptyBirth, toBirthInput, useKundliProfiles } from './birth-fields';
import { SampleNote } from './sample-note';
import { ScoreMeter } from './score-meter';

const VERDICTS = ['excellent', 'good', 'average', 'bad'] as const;

/** Our own reading of the score, used when the provider's verdict isn't one we label. */
function verdictFor(total: number, max: number): (typeof VERDICTS)[number] {
  const r = max ? total / max : 0;
  return r >= 0.89 ? 'excellent' : r >= 0.69 ? 'good' : r >= 0.5 ? 'average' : 'bad';
}

export function MatchTool() {
  const t = useTranslations('astrology.matching');
  const tb = useTranslations('astrology.birth');
  const tc = useTranslations('astrology.common');
  const tk = useTranslations('astrology.kundli');
  const locale = useLocale();
  const { profiles } = useKundliProfiles();
  const [girl, setGirl] = useState(emptyBirth);
  const [boy, setBoy] = useState(emptyBirth);
  const [result, setResult] = useState<KundliMatch | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const results = useRef<HTMLDivElement>(null);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const g = toBirthInput(girl);
    const b = toBirthInput(boy);
    if (!g || !b) {
      setError(tb('placeRequired'));
      return;
    }
    setLoading(true);
    setError('');
    try {
      setResult(await api.kundliMatch(g, b, astroLang(locale)));
      requestAnimationFrame(() => results.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    } catch (err) {
      setError((err as Error).message || tc('error'));
    } finally {
      setLoading(false);
    }
  };

  const verdict = result
    ? (VERDICTS as readonly string[]).includes(result.verdict.type)
      ? (result.verdict.type as (typeof VERDICTS)[number])
      : verdictFor(result.total, result.max)
    : null;

  return (
    <div className="space-y-8">
      <form onSubmit={submit} className="space-y-5">
        <div className="grid gap-6 lg:grid-cols-2">
          <fieldset className="card bg-white p-6">
            <legend className="sr-only">{t('girl')}</legend>
            <h2 className="mb-4 font-display text-base font-bold uppercase tracking-wider text-accent" aria-hidden="true">
              {t('girl')}
            </h2>
            <BirthFields value={girl} onChange={setGirl} profiles={profiles} />
          </fieldset>
          <fieldset className="card bg-white p-6">
            <legend className="sr-only">{t('boy')}</legend>
            <h2 className="mb-4 font-display text-base font-bold uppercase tracking-wider text-accent" aria-hidden="true">
              {t('boy')}
            </h2>
            <BirthFields value={boy} onChange={setBoy} profiles={profiles} />
          </fieldset>
        </div>
        <div className="mx-auto max-w-md space-y-3">
          <FormError message={error} />
          <button type="submit" className="btn-primary w-full" disabled={loading}>
            {loading ? tc('loading') : t('submit')}
          </button>
        </div>
      </form>

      {result && verdict ? (
        <div ref={results} className="scroll-mt-24 space-y-6">
          <SampleNote source={result.source} />
          <section className="card grid items-center gap-6 bg-white p-6 md:grid-cols-[auto_1fr]">
            <ScoreMeter value={result.total} max={result.max} label={t(`verdicts.${verdict}`)} />
            <div>
              <p className="font-display text-2xl font-black">{t('score', { total: result.total, max: result.max })}</p>
              {result.verdict.description ? <p className="mt-2 text-sm text-muted-foreground">{result.verdict.description}</p> : null}
              {result.exceptions.length ? (
                <ul className="mt-3 list-disc pl-5 text-sm text-muted-foreground">
                  {result.exceptions.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          </section>

          <section className="card bg-white p-6">
            <h2 className="mb-4 font-display text-base font-bold uppercase tracking-wider text-accent">{t('kootas')}</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-3xs uppercase tracking-wider text-muted-foreground">
                    <th className="py-2 pr-3">{t('koota')}</th>
                    <th className="py-2 pr-3">{t('girl')}</th>
                    <th className="py-2 pr-3">{t('boy')}</th>
                    <th className="py-2 text-right">{t('points')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y" style={{ borderColor: 'hsl(var(--border) / 0.4)' }}>
                  {result.kootas.map((k) => (
                    <tr key={k.name} title={k.description}>
                      <td className="py-2 pr-3 font-semibold">{k.name}</td>
                      <td className="py-2 pr-3">{k.girl}</td>
                      <td className="py-2 pr-3">{k.boy}</td>
                      <td className="py-2 text-right tabular-nums">
                        <span className={k.obtained === 0 ? 'font-bold text-red-700' : 'font-bold'}>{k.obtained}</span> / {k.max}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="card bg-white p-6">
            <h2 className="mb-4 font-display text-base font-bold uppercase tracking-wider text-accent">{t('manglik')}</h2>
            <div className="grid gap-4 md:grid-cols-2">
              <Person title={t('girl')} p={result.girl} present={tk('present')} absent={tk('absent')} nak={t('nakshatra')} rasi={t('rasi')} mangal={tk('mangal')} />
              <Person title={t('boy')} p={result.boy} present={tk('present')} absent={tk('absent')} nak={t('nakshatra')} rasi={t('rasi')} mangal={tk('mangal')} />
            </div>
          </section>

          <aside className="card flex flex-wrap items-center justify-between gap-4 bg-accent-soft p-6">
            <div>
              <h2 className="font-display text-lg font-bold">{t('ctaTitle')}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{t('ctaBody')}</p>
            </div>
            <Link href="/puja?q=vivah" className="btn-primary">
              {t('ctaButton')}
            </Link>
          </aside>
        </div>
      ) : null}
    </div>
  );
}

function Person(props: { title: string; p: MatchPerson; present: string; absent: string; nak: string; rasi: string; mangal: string }) {
  const { p } = props;
  return (
    <div className="rounded-2xl bg-accent-soft p-4">
      <p className="font-bold">{props.title}</p>
      <dl className="mt-2 space-y-1 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">{props.nak}</dt>
          <dd className="font-semibold">{p.nakshatra || '—'}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">{props.rasi}</dt>
          <dd className="font-semibold">{p.rasi || '—'}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted-foreground">{props.mangal}</dt>
          <dd className={`font-semibold ${p.mangalDosha?.present ? 'text-amber-800' : 'text-green-800'}`}>
            {p.mangalDosha ? (p.mangalDosha.present ? props.present : props.absent) : '—'}
          </dd>
        </div>
      </dl>
      {p.mangalDosha?.description ? <p className="mt-2 text-xs text-muted-foreground">{p.mangalDosha.description}</p> : null}
    </div>
  );
}
