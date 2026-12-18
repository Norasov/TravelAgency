import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router';
import type { StayQuery } from '@/api/stays';

const num = (v: string | null) => (v != null && v !== '' && !Number.isNaN(Number(v)) ? Number(v) : undefined);

/** Короткие имена параметров в адресе: /stays?destination=…&checkIn=…&checkOut=…&guests=2. */
const KEYS: Record<keyof StayQuery, string> = {
  destinationId: 'destination',
  checkIn: 'checkIn',
  checkOut: 'checkOut',
  guests: 'guests',
  priceFrom: 'priceFrom',
  priceTo: 'priceTo',
  breakfast: 'breakfast',
  onlyAvailable: 'available',
  sortBy: 'sort',
  sortDesc: 'desc',
  page: 'page',
};

/** Фильтры каталога домов и выбранные даты на карточке дома — в адресе, как у туров (ТЗ 3.2). */
export function useStayQuery() {
  const [params, setParams] = useSearchParams();
  const query = useMemo<StayQuery>(
    () => ({
      destinationId: params.get('destination') ?? undefined,
      checkIn: params.get('checkIn') ?? undefined,
      checkOut: params.get('checkOut') ?? undefined,
      guests: num(params.get('guests')),
      priceFrom: num(params.get('priceFrom')),
      priceTo: num(params.get('priceTo')),
      breakfast: params.get('breakfast') === '1' || undefined,
      onlyAvailable: params.get('available') === '1' || undefined,
      sortBy: (params.get('sort') as StayQuery['sortBy']) ?? undefined,
      sortDesc: params.get('desc') === '1' || undefined,
      page: num(params.get('page')),
    }),
    [params],
  );

  const update = useCallback(
    (patch: Partial<StayQuery>) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [key, value] of Object.entries(patch)) {
            const name = KEYS[key as keyof StayQuery];
            if (value === undefined || value === '' || value === false) next.delete(name);
            else next.set(name, value === true ? '1' : String(value));
          }
          if (!('page' in patch)) next.delete('page');
          return next;
        },
        { replace: !('page' in patch), preventScrollReset: true, flushSync: true },
      );
    },
    [setParams],
  );

  const reset = useCallback(() => setParams(new URLSearchParams(), { replace: true }), [setParams]);
  return { query, update, reset };
}

/** Даты и гости, которые карточка дома и бронь берут из каталога. */
export function stayTripParams(q: Pick<StayQuery, 'checkIn' | 'checkOut' | 'guests'>) {
  const p = new URLSearchParams();
  if (q.checkIn && q.checkOut) {
    p.set('checkIn', q.checkIn);
    p.set('checkOut', q.checkOut);
  }
  if (q.guests) p.set('guests', String(q.guests));
  return p.toString();
}
