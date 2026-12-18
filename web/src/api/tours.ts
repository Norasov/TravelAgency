import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { usePrefs } from '@/lib/prefs';
import { api, getData, getPaged, type Envelope, type Schemas } from './client';
import type { TourDetails, TourListItem } from './catalog';

export type TourType = Schemas['TourType'];
export type Departure = Schemas['DepartureListItemDto'];
export type Destination = Schemas['DestinationDto'];
export type DestinationListItem = Schemas['DestinationListItemDto'];
export type Country = Schemas['CountryListItemDto'];
export type RoomType = Schemas['RoomTypeListItemDto'];
export type MealPlan = Schemas['MealPlanListItemDto'];
export type ExtraService = Schemas['ExtraServiceListItemDto'];
export type PriceCalculation = Schemas['PriceCalculationDto'];
export type CalculatePrice = Schemas['CalculatePriceDto'];

export const TOUR_TYPES: TourType[] = ['Weekend', 'Excursion', 'Trekking', 'JeepTour', 'Beach', 'Combined', 'Health', 'Ski'];

/** Поля TourFilter backend (ФТ-4.3, ФТ-12.2) в том виде, в каком они лежат в адресе страницы. */
export interface TourQuery {
  countryId?: string;
  destinationId?: string;
  tourType?: TourType;
  dateFrom?: string;
  dateTo?: string;
  priceFrom?: number;
  priceTo?: number;
  nights?: number;
  hotelStars?: number;
  onlyAvailable?: boolean;
  domestic?: boolean;
  weekend?: boolean;
  guideLanguage?: string;
  sortBy?: 'price' | 'date' | 'nights' | 'title' | 'popularity';
  sortDesc?: boolean;
  page?: number;
}

export const CATALOG_PAGE_SIZE = 12;

/** Каталог туров: фильтры, сортировка и страница считаются в БД (ТЗ 3.1 — по 12 на странице). */
export function useToursCatalog(query: TourQuery) {
  const language = usePrefs((s) => s.language);
  return useQuery({
    queryKey: ['tours', 'catalog', language, query],
    queryFn: ({ signal }) =>
      getPaged<TourListItem>('/tours', {
        CountryId: query.countryId,
        DestinationId: query.destinationId,
        TourType: query.tourType,
        DateFrom: query.dateFrom,
        DateTo: query.dateTo,
        PriceFrom: query.priceFrom,
        PriceTo: query.priceTo,
        Nights: query.nights,
        HotelStars: query.hotelStars,
        OnlyAvailable: query.onlyAvailable || undefined,
        Domestic: query.domestic,
        Weekend: query.weekend || undefined,
        GuideLanguage: query.guideLanguage,
        SortBy: query.sortBy,
        SortDesc: query.sortDesc || undefined,
        PageNumber: query.page ?? 1,
        PageSize: CATALOG_PAGE_SIZE,
      }, signal),
    // Пока грузится следующая страница или новый фильтр, на экране остаётся прежний список.
    placeholderData: keepPreviousData,
  });
}

export function useTour(id: string) {
  const language = usePrefs((s) => s.language);
  return useQuery({ queryKey: ['tour', id, language], queryFn: () => getData<TourDetails>(`/tours/${id}`) });
}

/** Все будущие выезды тура (в карточке тура — только ближайшие). */
export function useTourDepartures(id: string) {
  const language = usePrefs((s) => s.language);
  return useQuery({
    queryKey: ['tour', id, 'departures', language],
    queryFn: async () => (await getPaged<Departure>(`/tours/${id}/departures`, { PageSize: 100 })).data ?? [],
  });
}

// Справочники меняются редко: держим их 10 минут.
const DICTIONARY = { staleTime: 10 * 60_000 };

function useDictionary<T>(path: string) {
  const language = usePrefs((s) => s.language);
  return useQuery({ queryKey: ['dictionary', path, language], queryFn: () => getData<T[]>(path), ...DICTIONARY });
}

export const useCountries = () => useDictionary<Country>('/countries');
export const useDestinations = () => useDictionary<DestinationListItem>('/destinations');
export const useRoomTypes = () => useDictionary<RoomType>('/room-types');
export const useMealPlans = () => useDictionary<MealPlan>('/meal-plans');
export const useExtraServices = () => useDictionary<ExtraService>('/extra-services');

/** Направления Таджикистана: гостевые дома и туры партнёров бывают только внутри страны. */
export function useHomeDestinations() {
  const countries = useCountries();
  const destinations = useDestinations();
  const home = countries.data?.find((c) => ['Таджикистан', 'Tajikistan', 'Тоҷикистон'].includes(c.name ?? ''));
  return destinations.data && countries.data ? destinations.data.filter((d) => !home || d.countryId === home.id) : undefined;
}

export function useDestination(id: string) {
  const language = usePrefs((s) => s.language);
  return useQuery({ queryKey: ['destination', id, language], queryFn: () => getData<Destination>(`/destinations/${id}`) });
}

/** Задержка поиска по мере ввода (ТЗ 8.2): запрос уходит через 300 мс после последнего символа. */
export const SEARCH_DELAY = 300;

/** Значение, которое меняется не чаще, чем раз в delay мс после последнего изменения. */
export function useDebounced<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

/**
 * Калькулятор (ФФ-1.3): стоимость считает только сервер, запрос уходит через 400 мс после последнего изменения.
 * POST /pricing/calculate ничего не записывает, поэтому его можно повторять как чтение.
 */
export function usePriceCalculation(input: CalculatePrice | null) {
  const language = usePrefs((s) => s.language);
  const debounced = useDebounced(input, 400);
  return useQuery({
    queryKey: ['pricing', language, debounced],
    enabled: debounced != null,
    queryFn: async () => (await api.post<Envelope<PriceCalculation>>('/pricing/calculate', debounced)).data.data!,
    placeholderData: keepPreviousData,
    staleTime: 60_000,
  });
}
