import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import type { TourQuery, TourType } from '@/api/tours';

const num = (v: string | null) => (v != null && v !== '' && !Number.isNaN(Number(v)) ? Number(v) : undefined);
const bool = (v: string | null) => (v === '1' ? true : v === '0' ? false : undefined);

/** Короткие имена параметров в адресе. */
const KEYS: Record<keyof TourQuery, string> = {
  countryId: 'country',
  destinationId: 'destination',
  tourType: 'type',
  dateFrom: 'dateFrom',
  dateTo: 'dateTo',
  priceFrom: 'priceFrom',
  priceTo: 'priceTo',
  nights: 'nights',
  hotelStars: 'stars',
  onlyAvailable: 'available',
  domestic: 'domestic',
  weekend: 'weekend',
  guideLanguage: 'guide',
  sortBy: 'sort',
  sortDesc: 'desc',
  page: 'page',
};

/**
 * Фильтры каталога живут в адресе (ТЗ 3.2): /tours?country=…&weekend=1&page=2.
 * «Назад» возвращает к тому же списку, ссылкой можно поделиться.
 */
export function useTourQuery() {
  const [params, setParams] = useSearchParams();

  const query = useMemo<TourQuery>(
    () => ({
      countryId: params.get('country') ?? undefined,
      destinationId: params.get('destination') ?? undefined,
      tourType: (params.get('type') as TourType | null) ?? undefined,
      dateFrom: params.get('dateFrom') ?? undefined,
      dateTo: params.get('dateTo') ?? undefined,
      priceFrom: num(params.get('priceFrom')),
      priceTo: num(params.get('priceTo')),
      nights: num(params.get('nights')),
      hotelStars: num(params.get('stars')),
      onlyAvailable: bool(params.get('available')),
      domestic: bool(params.get('domestic')),
      weekend: bool(params.get('weekend')),
      guideLanguage: params.get('guide') ?? undefined,
      sortBy: (params.get('sort') as TourQuery['sortBy']) ?? undefined,
      sortDesc: bool(params.get('desc')),
      page: num(params.get('page')),
    }),
    [params],
  );

  /** Текст из строки поиска на главной («Куда») и число туристов — их несёт адрес до карточки тура. */
  const extra = useMemo(
    () => ({ q: params.get('q') ?? '', adults: num(params.get('adults')), children: num(params.get('children')) }),
    [params],
  );


  /** Меняет фильтры; любой новый фильтр возвращает на первую страницу. */
  const update = useCallback(
    (patch: Partial<TourQuery> & { q?: string | null }, options?: { keepPage?: boolean }) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(patch)) {
            const name = key === 'q' ? 'q' : KEYS[key as keyof TourQuery];
            if (value === undefined || value === null || value === '' || value === false) next.delete(name);
            else next.set(name, value === true ? '1' : String(value));
          }
          if (!options?.keepPage && !('page' in patch)) next.delete('page');
          return next;
        },
        // Страницы списка — отдельные шаги истории, правка фильтра — нет.
        // flushSync: галочки и списки сразу показывают новое значение, без мигания старого (по умолчанию переход идёт через startTransition).
        { replace: !('page' in patch), preventScrollReset: true, flushSync: true },
      );
    },
    [setParams],
  );

  const reset = useCallback(
    (keep: Record<string, string> = {}) => setParams(new URLSearchParams(keep), { replace: true }),
    [setParams],
  );

  return { query, extra, update, reset, params };
}
