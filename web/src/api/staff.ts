import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api, getData, getPaged, postData, type Envelope, type Schemas } from './client';
import { queryClient } from './queryClient';
import { usePrefs } from '@/lib/prefs';

/** Запросы панели менеджера (Э-3.x). Сервер проверяет роль по токену в каждом запросе. */
export type StaffBookingItem = Schemas['BookingListItemDto'];
export type ClientItem = Schemas['ClientListItemDto'];
export type Client = Schemas['ClientDto'];
export type ClientInput = Schemas['CreateClientDto'];
export type PaymentInput = Schemas['CreatePaymentDto'];
export type PaymentMethod = Schemas['PaymentMethod'];
export type UpdateBooking = Schemas['UpdateBookingDto'];
export type Debtor = Schemas['DebtorDto'];
export type Occupancy = Schemas['OccupancyDto'];
export type StayOccupancyReport = Schemas['GuesthouseOccupancyReportDto'];
export type StayBookingItem = Schemas['GuesthouseBookingListItemDto'];
export type TourInput = Schemas['CreateTourDto'];
export type TourFull = Schemas['TourDto'];
export type DepartureFull = Schemas['DepartureDto'];
export type Hotel = Schemas['HotelListItemDto'];
export type Currency = Schemas['CurrencyDto'];

export const PAYMENT_METHODS: PaymentMethod[] = ['Cash', 'Card', 'BankTransfer'];
export const STAFF_PAGE_SIZE = 20;

/** Пустые значения в запрос не попадают: сервер отличает «не задано» от пустой строки. */
const clean = (params: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''));

export interface BookingsQuery {
  status?: string;
  startFrom?: string;
  startTo?: string;
  number?: string;
  clientId?: string;
  guesthouseId?: string;
  sortBy?: string;
  sortDesc?: boolean;
  page?: number;
  pageSize?: number;
}

export function useStaffBookings(q: BookingsQuery, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ['staff', 'bookings', q],
    queryFn: ({ signal }) =>
      getPaged<StaffBookingItem>(
        '/bookings',
        clean({
          Status: q.status,
          StartFrom: q.startFrom,
          StartTo: q.startTo,
          Number: q.number,
          ClientId: q.clientId,
          SortBy: q.sortBy,
          SortDesc: q.sortDesc,
          PageNumber: q.page ?? 1,
          PageSize: q.pageSize ?? STAFF_PAGE_SIZE,
        }),
        signal,
      ),
    placeholderData: keepPreviousData,
  });
}

export function useStaffStayBookings(q: BookingsQuery, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ['staff', 'stay-bookings', q],
    queryFn: ({ signal }) =>
      getPaged<StayBookingItem>(
        '/guesthouse-bookings',
        clean({
          Status: q.status,
          DateFrom: q.startFrom,
          DateTo: q.startTo,
          GuesthouseId: q.guesthouseId,
          Number: q.number,
          ClientId: q.clientId,
          SortBy: q.sortBy,
          SortDesc: q.sortDesc,
          PageNumber: q.page ?? 1,
          PageSize: q.pageSize ?? STAFF_PAGE_SIZE,
        }),
        signal,
      ),
    placeholderData: keepPreviousData,
  });
}

export function useClients(search: string, page: number, sortBy?: string, sortDesc?: boolean) {
  return useQuery({
    queryKey: ['staff', 'clients', search, page, sortBy, sortDesc],
    queryFn: ({ signal }) => getPaged<ClientItem>('/clients', clean({ Search: search.trim(), PageNumber: page, PageSize: STAFF_PAGE_SIZE, SortBy: sortBy, SortDesc: sortDesc }), signal),
    placeholderData: keepPreviousData,
  });
}

export function useClient(id: string) {
  return useQuery({ queryKey: ['staff', 'client', id], queryFn: () => getData<Client>(`/clients/${id}`), enabled: Boolean(id), retry: false });
}

export const createClient = (body: ClientInput) => postData<Client>('/clients', body);
export async function updateClient(id: string, body: ClientInput) {
  const { data } = await api.put<Envelope<Client>>(`/clients/${id}`, body);
  return data;
}

export const addPayment = (bookingId: string, body: PaymentInput) => postData<unknown>(`/bookings/${bookingId}/payments`, body);
export const addStayPayment = (bookingId: string, body: PaymentInput) => postData<unknown>(`/guesthouse-bookings/${bookingId}/payments`, body);
export async function updateBooking(id: string, body: UpdateBooking) {
  const { data } = await api.put<Envelope<unknown>>(`/bookings/${id}`, body);
  return data;
}

export function useDebtors() {
  return useQuery({ queryKey: ['staff', 'debtors'], queryFn: () => getData<Debtor[]>('/reports/debtors') });
}

export function useOccupancy(days: number, enabled = true) {
  return useQuery({ enabled, queryKey: ['staff', 'occupancy', days], queryFn: () => getData<Occupancy[]>('/reports/occupancy', { Days: days }), placeholderData: keepPreviousData });
}

export function useStayOccupancy(from?: string, to?: string) {
  return useQuery({
    queryKey: ['staff', 'stay-occupancy', from, to],
    queryFn: () => getData<StayOccupancyReport>('/reports/guesthouse-occupancy', clean({ From: from, To: to })),
    placeholderData: keepPreviousData,
  });
}

/** Все туры для сотрудника: поиск и пагинация выполняются сервером до выдачи страницы. */
export function useStaffTours(search: string, page: number) {
  const language = usePrefs((s) => s.language);
  return useQuery({
    queryKey: ['staff', 'tours', language, search, page],
    queryFn: ({ signal }) => getPaged<Schemas['TourListItemDto']>('/tours/staff', { Search: search || undefined, PageNumber: page, PageSize: 20 }, signal),
    placeholderData: keepPreviousData,
  });
}

/** Выбор для создания брони: только опубликованные доступные туры. */
export function useBookableTours() {
  const language = usePrefs((s) => s.language);
  return useQuery({
    queryKey: ['staff', 'bookable-tours', language],
    // Все страницы публичного каталога: сервер отдаёт не больше 100 за раз (Б-14).
    queryFn: async ({ signal }) => {
      const all: Schemas['TourListItemDto'][] = [];
      for (let page = 1; ; page++) {
        const r = await getPaged<Schemas['TourListItemDto']>('/tours', { SortBy: 'title', PageNumber: page, PageSize: 100 }, signal);
        all.push(...(r.data ?? []));
        if (page >= (r.totalPages ?? 1)) return all;
      }
    },
  });
}

/** Тур для редактора: русские тексты основные, английские и таджикские приходят отдельными полями (Б-14). */
export function useTourForEdit(id: string) {
  return useQuery({
    queryKey: ['staff', 'tour-edit', id],
    enabled: Boolean(id),
    retry: false,
    queryFn: async () => {
      // ru явно: при tg/en в шапке сервер подставил бы перевод в основные поля.
      const r = await api.get<Envelope<TourFull>>(`/tours/${id}`, { headers: { 'Accept-Language': 'ru' } });
      return r.data.data!;
    },
  });
}

export const createTour = (body: TourInput) => postData<TourFull>('/tours', body);
export async function updateTour(id: string, body: TourInput) {
  const { data } = await api.put<Envelope<TourFull>>(`/tours/${id}`, body);
  return data;
}

export const createDeparture = (tourId: string, body: Schemas['CreateDepartureDto']) => postData<DepartureFull>(`/tours/${tourId}/departures`, body);
export async function updateDeparture(id: string, body: Schemas['UpdateDepartureDto']) {
  const { data } = await api.put<Envelope<DepartureFull>>(`/departures/${id}`, body);
  return data;
}
export const cancelDeparture = (id: string, reason: string) => postData<unknown>(`/departures/${id}/cancel`, { reason });

export function useHotels() {
  return useQuery({ queryKey: ['hotels'], queryFn: () => getData<Hotel[]>('/hotels'), staleTime: 10 * 60_000 });
}

export function useCurrencies() {
  return useQuery({ queryKey: ['currencies'], queryFn: () => getData<Currency[]>('/currencies'), staleTime: 10 * 60_000 });
}

/** После записи перечитываем всё, что показывает панель: списки, счётчики, карточки. */
export const refreshStaff = () => queryClient.invalidateQueries({ queryKey: ['staff'] });
