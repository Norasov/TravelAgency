import { useTranslation } from 'react-i18next';
import type { ApproxPrice } from '@/api/catalog';
import { formatNumber, formatSomoni } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';
import { cn } from '@/lib/cn';

/**
 * Сумма в сомони (ТЗ 6.1). long — «450 сомони», как в эталоне на карточках; short — «450 сом.» для таблиц.
 * Цена в валюте показа «≈ $41» берётся только из approxPrices backend — фронтенд по курсу не считает.
 */
export function useMoney() {
  const { t } = useTranslation();
  const lang = usePrefs((s) => s.language);
  return {
    long: (amount: number) => t('money.somoniLong', { amount: formatNumber(amount, lang) }),
    short: (amount: number) => formatSomoni(amount, lang),
  };
}

const SYMBOL: Record<string, string> = { USD: '$', RUB: '₽', EUR: '€' };

export function ApproxPriceTag({ prices, className }: { prices?: ApproxPrice[] | null; className?: string }) {
  const { t } = useTranslation();
  const { currency, language } = usePrefs();
  if (currency === 'TJS') return null;
  const match = prices?.find((p) => p.currency === currency);
  if (!match?.amount) return null;
  const n = formatNumber(match.amount, language);
  const text = currency === 'USD' || language === 'en' ? `≈ ${SYMBOL[currency]}${n}` : `≈ ${n} ${SYMBOL[currency]}`;
  return (
    <span className={cn('tabular-nums', className)} title={t('currency.approxHint')}>
      {text}
      <span className="sr-only">. {t('currency.approxHint')}</span>
    </span>
  );
}
