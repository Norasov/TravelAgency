import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/cn';

/** Номера страниц вокруг текущей: 1 … 4 5 6 … 12. */
function pages(current: number, total: number): Array<number | 'gap'> {
  const set = new Set([1, total, current - 1, current, current + 1].filter((p) => p >= 1 && p <= total));
  const sorted = [...set].sort((a, b) => a - b);
  const out: Array<number | 'gap'> = [];
  sorted.forEach((p, i) => {
    if (i > 0 && p - sorted[i - 1] > 1) out.push('gap');
    out.push(p);
  });
  return out;
}

/** Постраничный вывод каталога (ТЗ 3.1): «Назад», номера страниц, «Дальше». */
export function Pagination({ page, total, onChange }: { page: number; total: number; onChange: (page: number) => void }) {
  const { t } = useTranslation();
  if (total <= 1) return null;
  const btn = 'flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-field px-3 font-label text-label-md transition-colors duration-state-change';
  return (
    <nav aria-label={t('catalog.pagination')} className="flex flex-wrap items-center justify-center gap-1">
      <button type="button" className={cn(btn, 'hover:bg-white/10 disabled:opacity-40')} disabled={page <= 1} onClick={() => onChange(page - 1)}>
        <ChevronLeft className="size-4" aria-hidden />
        {t('catalog.prev')}
      </button>
      {pages(page, total).map((p, i) =>
        p === 'gap' ? (
          <span key={`gap-${i}`} className="px-1 text-sky-light" aria-hidden>
            …
          </span>
        ) : (
          <button
            key={p}
            type="button"
            className={cn(btn, 'tabular-nums', p === page ? 'bg-sky-accent text-on-sky-accent' : 'hover:bg-white/10')}
            aria-current={p === page ? 'page' : undefined}
            aria-label={t('catalog.page', { page: p })}
            onClick={() => onChange(p)}
          >
            {p}
          </button>
        ),
      )}
      <button type="button" className={cn(btn, 'hover:bg-white/10 disabled:opacity-40')} disabled={page >= total} onClick={() => onChange(page + 1)}>
        {t('catalog.next')}
        <ChevronRight className="size-4" aria-hidden />
      </button>
    </nav>
  );
}
