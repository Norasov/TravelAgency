import { useQueries, useQuery } from '@tanstack/react-query';
import { usePrefs } from '@/lib/prefs';
import { getData, getPaged, type Schemas } from './client';

export type TourListItem = Schemas['TourListItemDto'];
export type TourDetails = Schemas['TourDto'];
export type StayListItem = Schemas['GuesthouseListItemDto'];
export type StayDetails = Schemas['GuesthouseDto'];
export type ApproxPrice = Schemas['ApproxPriceDto'];

/** Туры на ближайшие выходные по Таджикистану (ФТ-12.2) для полосы на главной. */
export function useWeekendTours(limit = 3) {
  const language = usePrefs((s) => s.language);
  return useQuery({
    queryKey: ['tours', 'weekend', language, limit],
    queryFn: async () => {
      // Сначала туры с выездом в эти выходные; если их меньше трёх (например, в пятницу вечером),
      // полоса добирается ближайшими турами по Таджикистану, чтобы не оставалась полупустой.
      const weekend = (await getPaged<TourListItem>('/tours', { Domestic: true, Weekend: true, PageSize: limit })).data ?? [];
      if (weekend.length >= limit) return weekend;
      const domestic = (await getPaged<TourListItem>('/tours', { Domestic: true, SortBy: 'date', PageSize: limit * 2 })).data ?? [];
      const seen = new Set(weekend.map((t) => t.id));
      return [...weekend, ...domestic.filter((t) => !seen.has(t.id))].slice(0, limit);
    },
  });
}

/** Карточки туров: ближайший выезд со свободными местами и имя гида — из карточки тура. */
export function useTourDetails(ids: string[]) {
  const language = usePrefs((s) => s.language);
  return useQueries({
    queries: ids.map((id) => ({
      queryKey: ['tour', id, language],
      queryFn: () => getData<TourDetails>(`/tours/${id}`),
      staleTime: 30_000,
    })),
  });
}

export function useFeaturedStays(limit = 3) {
  const language = usePrefs((s) => s.language);
  return useQuery({
    queryKey: ['stays', 'featured', language, limit],
    queryFn: async () => (await getPaged<StayListItem>('/guesthouses', { PageSize: limit })).data ?? [],
  });
}

/** Имя хозяина — из карточки дома, пока нет публичного профиля партнёра (Б-12). */
export function useStayDetails(ids: string[]) {
  const language = usePrefs((s) => s.language);
  return useQueries({
    queries: ids.map((id) => ({
      queryKey: ['stay', id, language],
      queryFn: () => getData<StayDetails>(`/guesthouses/${id}`),
      staleTime: 30_000,
    })),
  });
}
