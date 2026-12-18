import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { getData, getPaged, postData, type Schemas } from './client';
import type { StayDetails, StayListItem } from './catalog';
import type { CancelResult } from './bookings';
import { usePrefs } from '@/lib/prefs';

export type StayRoom = Schemas['GuesthouseRoomDto'];
export type StayBooking = Schemas['GuesthouseBookingDto'];
export type CreateStayBooking = Schemas['CreateGuesthouseBookingDto'];

/** Фильтры каталога гостевых домов (ФФ-1.5) — поля GuesthouseFilter. */
export interface StayQuery {
  destinationId?: string;
  checkIn?: string;
  checkOut?: string;
  guests?: number;
  priceFrom?: number;
  priceTo?: number;
  breakfast?: boolean;
  onlyAvailable?: boolean;
  sortBy?: 'price' | 'date' | 'popularity';
  sortDesc?: boolean;
  page?: number;
}

export function useStaysCatalog(query: StayQuery) {
  const language = usePrefs((s) => s.language);
  // Свободные комнаты сервер считает только на обе даты сразу.
  const dates = query.checkIn && query.checkOut ? { CheckIn: query.checkIn, CheckOut: query.checkOut } : {};
  return useQuery({
    queryKey: ['stays', 'catalog', language, query],
    queryFn: () =>
      getPaged<StayListItem>('/guesthouses', {
        DestinationId: query.destinationId,
        ...dates,
        Guests: query.guests,
        PriceFrom: query.priceFrom,
        PriceTo: query.priceTo,
        Breakfast: query.breakfast || undefined,
        OnlyAvailable: (dates.CheckIn && query.onlyAvailable) || undefined,
        SortBy: query.sortBy,
        SortDesc: query.sortDesc,
        PageNumber: query.page ?? 1,
        PageSize: 12,
      }),
    placeholderData: keepPreviousData,
  });
}

/** Карточка дома; с датами — свободные комнаты на эти ночи. */
export function useStay(id: string, checkIn?: string, checkOut?: string) {
  const language = usePrefs((s) => s.language);
  const dates = checkIn && checkOut ? { checkIn, checkOut } : undefined;
  return useQuery({
    queryKey: ['stay', id, language, dates ?? null],
    queryFn: () => getData<StayDetails>(`/guesthouses/${id}`, dates),
    placeholderData: keepPreviousData,
    retry: false,
  });
}

export const useStayBooking = (id: string) =>
  useQuery({ queryKey: ['stay-booking', id], queryFn: () => getData<StayBooking>(`/guesthouse-bookings/${id}`), retry: false });

export const createStayBooking = async (body: CreateStayBooking) => (await postData<StayBooking>('/guesthouse-bookings', body)).data!;

export const cancelStayBooking = async (id: string, reason: string) =>
  (await postData<CancelResult>(`/guesthouse-bookings/${id}/cancel`, { reason })).data!;

/** Ночей между датами (как DayNumber в backend). */
export const nightsBetween = (checkIn: string, checkOut: string) =>
  Math.round((Date.parse(checkOut) - Date.parse(checkIn)) / 86_400_000);

/**
 * Цена брони дома — как в GuesthouseBookingService: цена × ночи × комнаты, до целого; без сезонов и скидок.
 * Предоплата 30 %, а если до заезда меньше 14 дней — 100 % (Pricing:FullPrepaymentDaysThreshold).
 */
export function stayPrice(pricePerNight: number, nights: number, rooms: number, daysBefore: number) {
  const total = Math.round(pricePerNight * nights * rooms);
  const prepaymentPercent = daysBefore < 14 ? 100 : 30;
  return { total, prepaymentPercent, prepayment: Math.round((total * prepaymentPercent) / 100) };
}
