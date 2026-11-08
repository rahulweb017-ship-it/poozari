import { DEFAULT_CURRENCIES, formatMoney, type Currency } from '@poozari/shared';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { T } from '@/components/ui';
import { api } from './api';
import { useI18n } from './i18n';
import { storage } from './storage';

const CURRENCY_KEY = 'poozari_currency';

const INR = DEFAULT_CURRENCIES.find((c) => c.code === 'INR') as Currency;

interface CurrencyState {
  /** Currency prices are displayed in. Payment is always taken in INR. */
  currency: Currency;
  /** Every currency the admin has switched on. */
  options: Currency[];
  setCurrencyCode: (code: string) => void;
  /** An INR amount in the chosen currency, e.g. 5100 -> "$61". */
  format: (amountInr: number) => string;
  /** The real charge, e.g. "₹5,100". Use it wherever money moves. */
  formatInrExact: (amountInr: number) => string;
  /** True when prices on screen are converted, so only approximate. */
  isConverted: boolean;
}

const CurrencyContext = createContext<CurrencyState | null>(null);

/**
 * Same behaviour as the web's CurrencyProvider. Rates come from the API and fall
 * back to the built-in defaults, so an outage never leaves prices blank.
 */
export function CurrencyProvider({ children }: { children: React.ReactNode }) {
  const [options, setOptions] = useState<Currency[]>(DEFAULT_CURRENCIES);
  const [code, setCode] = useState('INR');

  useEffect(() => {
    storage
      .getItemAsync(CURRENCY_KEY)
      .then((saved) => {
        if (saved) setCode(saved);
      })
      .catch(() => undefined);
    api
      .listCurrencies()
      .then((rates) => {
        if (rates.length) setOptions(rates);
      })
      .catch(() => undefined);
  }, []);

  const setCurrencyCode = useCallback((next: string) => {
    setCode(next);
    storage.setItemAsync(CURRENCY_KEY, next).catch(() => undefined);
  }, []);

  const value = useMemo<CurrencyState>(() => {
    const currency = options.find((c) => c.code === code) ?? INR;
    return {
      currency,
      options,
      setCurrencyCode,
      format: (amountInr) => formatMoney(amountInr, currency),
      formatInrExact: (amountInr) => formatMoney(amountInr, INR),
      isConverted: currency.code !== 'INR',
    };
  }, [code, options, setCurrencyCode]);

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency() {
  const ctx = useContext(CurrencyContext);
  if (!ctx) throw new Error('useCurrency must be used inside CurrencyProvider');
  return ctx;
}

/**
 * Shown next to an amount the customer is about to pay. Converted prices are only
 * approximate, so the exact INR charge has to be on screen before they commit.
 */
export function PriceNote({ amountInr }: { amountInr: number }) {
  const { isConverted, formatInrExact } = useCurrency();
  const { t } = useI18n();
  if (!isConverted) return null;
  return <T variant="caption">{t('common.currency.chargedAs', { amount: formatInrExact(amountInr) })}</T>;
}
