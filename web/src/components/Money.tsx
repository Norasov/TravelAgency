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

export function ApproxPriceTag({ prices, className }: { prices?: ApproxPrice[] | null; className?: string }) {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const match = prices?.find((p) => p.currency === 'USD');
  if (match?.amount == null) return null;
  const n = formatNumber(match.amount, language);
  return (
    <span className={cn('tabular-nums', className)} title={t('currency.approxHint')}>
      ≈ ${n}
      <span className="sr-only">. {t('currency.approxHint')}</span>
    </span>
  );
}
