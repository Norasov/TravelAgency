import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api, getData, getPaged, postData, type Envelope, type Schemas } from './client';
import { queryClient } from './queryClient';

/** Запросы кабинета партнёра (Э-4.x). PartnerId сервер берёт из токена — в запросах его нет. */
export type PartnerMe = Schemas['PartnerDto'];
export type PartnerProfileInput = Schemas['UpdatePartnerProfileDto'];
export type PartnerTour = Schemas['PartnerTourDto'];
export type PartnerStay = Schemas['PartnerGuesthouseDto'];
export type PartnerBooking = Schemas['PartnerBookingDto'];
export type PartnerPayout = Schemas['PartnerPayoutDto'];
export type ModerationStatus = Schemas['ModerationStatus'];
export type StayInput = Schemas['CreateGuesthouseDto'];
export type StayFull = Schemas['GuesthouseDto'];
export type Room = Schemas['GuesthouseRoomDto'];
export type RoomInput = Schemas['CreateRoomDto'];
export type RoomCalendar = Schemas['RoomCalendarDto'];

const clean = (params: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== ''));

export const usePartnerMe = () => useQuery({ queryKey: ['partner', 'me'], queryFn: () => getData<PartnerMe>('/partners/me') });

export async function updatePartnerMe(body: PartnerProfileInput) {
  const { data } = await api.put<Envelope<PartnerMe>>('/partners/me', body);
  return data;
}

export const useMyTours = (enabled = true) => useQuery({ enabled, queryKey: ['partner', 'tours'], queryFn: () => getData<PartnerTour[]>('/partners/me/tours') });
export const useMyStays = () => useQuery({ queryKey: ['partner', 'stays'], queryFn: () => getData<PartnerStay[]>('/partners/me/guesthouses') });

export interface PartnerBookingsQuery {
  kind?: string;
  status?: string;
  dateFrom?: string;
  dateTo?: string;
  /** date — по дате заезда или выезда; иначе новые сверху. */
  sortBy?: 'date';
  sortDesc?: boolean;
  page?: number;
  pageSize?: number;
}

/** Брони на свои объекты — только одобренному партнёру (иначе сервер отвечает 403). */
export function usePartnerBookings(q: PartnerBookingsQuery, enabled = true) {
  return useQuery({
    queryKey: ['partner', 'bookings', q],
    enabled,
    placeholderData: keepPreviousData,
    queryFn: () =>
      getPaged<PartnerBooking>(
        '/partners/me/bookings',
        clean({ Kind: q.kind, Status: q.status, DateFrom: q.dateFrom, DateTo: q.dateTo, SortBy: q.sortBy, SortDesc: q.sortDesc, PageNumber: q.page ?? 1, PageSize: q.pageSize ?? 20 }),
      ),
  });
}

export function usePayouts(page: number) {
  return useQuery({
    queryKey: ['partner', 'payouts', page],
    placeholderData: keepPreviousData,
    queryFn: () => getPaged<PartnerPayout>('/partners/me/payouts', { PageNumber: page, PageSize: 12 }),
  });
}

/** Дом для правки: русский текст (сервер отдаёт NameEn и DescriptionEn отдельно) и все комнаты, включая скрытые. */
export function useStayForEdit(id: string) {
  return useQuery({
    queryKey: ['partner', 'stay', id],
    enabled: Boolean(id),
    retry: false,
    queryFn: async () => (await api.get<Envelope<StayFull>>(`/guesthouses/${id}`, { headers: { 'Accept-Language': 'ru' } })).data.data!,
  });
}

export const createStay = (body: StayInput) => postData<StayFull>('/guesthouses', body);
export async function updateStay(id: string, body: StayInput) {
  const { data } = await api.put<Envelope<StayFull>>(`/guesthouses/${id}`, body);
  return data;
}

export const addRoom = (stayId: string, body: RoomInput) => postData<Room>(`/guesthouses/${stayId}/rooms`, body);
export async function updateRoom(stayId: string, roomId: string, body: RoomInput) {
  const { data } = await api.put<Envelope<Room>>(`/guesthouses/${stayId}/rooms/${roomId}`, body);
  return data;
}
export async function deleteRoom(stayId: string, roomId: string) {
  const { data } = await api.delete<Envelope<unknown>>(`/guesthouses/${stayId}/rooms/${roomId}`);
  return data;
}

export function useStayCalendar(id: string, from: string, to: string) {
  return useQuery({
    queryKey: ['partner', 'calendar', id, from, to],
    placeholderData: keepPreviousData,
    queryFn: () => getData<RoomCalendar[]>(`/guesthouses/${id}/calendar`, { from, to }),
  });
}

/** Закрыть blockedCount комнат на каждую ночь from–to включительно; 0 — открыть. */
export async function blockDates(roomId: string, body: Schemas['BlockDatesDto']) {
  const { data } = await api.put<Envelope<RoomCalendar>>(`/rooms/${roomId}/blocked-dates`, body);
  return data;
}

/** После записи перечитываем всё, что показывает кабинет. */
export const refreshPartner = () => queryClient.invalidateQueries({ queryKey: ['partner'] });
