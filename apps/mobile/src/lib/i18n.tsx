import { localized, localizedList } from '@poozari/shared';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { translate, type Lang, type MessageKey, type Vars } from '@/i18n';
import { storage } from './storage';

const LANG_KEY = 'poozari_lang';

// Mirrors the provider's state for plain helpers (date formatting) that cannot use hooks.
let currentLang: Lang = 'en';

export function getLang(): Lang {
  return currentLang;
}

/** Intl locale for dates and numbers in the current language. */
export function dateLocale(lang: Lang = currentLang) {
  return lang === 'hi' ? 'hi-IN' : 'en-IN';
}

/** Translate outside React (alerts, helpers). Components should prefer `useI18n().t`. */
export function t(key: MessageKey, vars?: Vars) {
  return translate(currentLang, key, vars);
}

interface I18nState {
  lang: Lang;
  ready: boolean;
  setLang: (lang: Lang) => void;
  t: (key: MessageKey, vars?: Vars) => string;
  /** Hindi catalogue field (e.g. `titleHi`) when reading in Hindi and it is filled, else the English. */
  loc: <R extends Record<string, any>>(row: R | null | undefined, field: string) => string;
  locList: <R extends Record<string, any>>(row: R | null | undefined, field: string) => string[];
}

const I18nContext = createContext<I18nState | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('en');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    storage
      .getItemAsync(LANG_KEY)
      .then((saved) => {
        if (saved === 'en' || saved === 'hi') {
          currentLang = saved;
          setLangState(saved);
        }
      })
      .catch(() => undefined)
      .finally(() => setReady(true));
  }, []);

  const setLang = useCallback((next: Lang) => {
    currentLang = next;
    setLangState(next);
    storage.setItemAsync(LANG_KEY, next).catch(() => undefined);
  }, []);

  const value = useMemo<I18nState>(
    () => ({
      lang,
      ready,
      setLang,
      t: (key, vars) => translate(lang, key, vars),
      loc: (row, field) => localized(row, field, lang),
      locList: (row, field) => localizedList(row, field, lang),
    }),
    [lang, ready, setLang],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used inside I18nProvider');
  return ctx;
}
