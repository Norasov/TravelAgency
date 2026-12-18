import { useQuery } from '@tanstack/react-query';
import { api, getData, getPaged, postData, type Envelope, type Schemas } from './client';
import type { BookingStatus } from '@/components/StatusBadge';

export type Booking = Schemas['BookingDto'];
export type Tourist = Schemas['TouristDto'];
export type TouristInput = Schemas['TouristInputDto'];
export type CreateBooking = Schemas['CreateBookingDto'];
export type CancelResult = Schemas['CancelBookingResultDto'];
type TourBookingItem = Schemas['BookingListItemDto'];
type StayBookingItem = Schemas['GuesthouseBookingListItemDto'];

/** Строка «Моих броней»: туры и гостевые дома в одном списке (ФФ-2.4). */
export interface MyBooking {
  kind: 'tour' | 'stay';
  id: string;
  number: string;
  status: BookingStatus;
  title: string;
  subtitle: string;
  start: string;
  end: string;
  total: number;
  paid: number;
  createdAt: string;
}

const fromTour = (b: TourBookingItem): MyBooking => ({
  kind: 'tour',
  id: b.id!,
  number: b.number ?? '',
  status: b.status as BookingStatus,
  title: b.tourTitle ?? '',
  subtitle: b.destinationName ?? '',
  start: b.startDate!,
  end: b.endDate!,
  total: b.totalAmount ?? 0,
  paid: b.paidAmount ?? 0,
  createdAt: b.createdAt!,
});

const fromStay = (b: StayBookingItem): MyBooking => ({
  kind: 'stay',
  id: b.id!,
  number: b.number ?? '',
  status: b.status as BookingStatus,
  title: b.guesthouseName ?? '',
  subtitle: b.roomName ?? '',
  start: b.checkIn!,
  end: b.checkOut!,
  total: b.totalAmount ?? 0,
  paid: b.paidAmount ?? 0,
  createdAt: b.createdAt!,
});

const MY = ['bookings', 'my'] as const;

/** Свои брони туров и гостевых домов (по 100 последних каждого вида). */
export function useMyBookings() {
  return useQuery({
    queryKey: MY,
    queryFn: async () => {
      const [tours, stays] = await Promise.all([
        getPaged<TourBookingItem>('/bookings/my', { PageSize: 100 }),
        getPaged<StayBookingItem>('/guesthouse-bookings/my', { PageSize: 100 }),
      ]);
      return [...(tours.data ?? []).map(fromTour), ...(stays.data ?? []).map(fromStay)];
    },
  });
}

export function useBooking(id: string) {
  return useQuery({ queryKey: ['booking', id], queryFn: () => getData<Booking>(`/bookings/${id}`), retry: false });
}

export async function createBooking(body: CreateBooking) {
  return (await postData<Booking>('/bookings', body)).data!;
}

export async function updateTourists(id: string, tourists: TouristInput[]) {
  const { data } = await api.put<Envelope<Booking>>(`/bookings/${id}/tourists`, { tourists });
  return data.data!;
}

export async function cancelBooking(id: string, reason: string) {
  return (await postData<CancelResult>(`/bookings/${id}/cancel`, { reason })).data!;
}

/** Точный расчёт до подтверждения: те же правила и права доступа, что у серверной отмены. */
export function previewBookingCancel(id: string, stay: boolean) {
  return getData<CancelResult>(`${stay ? '/guesthouse-bookings' : '/bookings'}/${id}/cancel-preview`);
}

export const MY_BOOKINGS_KEY = MY;

/** Вкладки «Моих броней»: активные, прошедшие, отменённые (ФФ-2.4). */
export type BookingTab = 'active' | 'past' | 'cancelled';
export function tabOf(b: Pick<MyBooking, 'status' | 'end'>, today: string): BookingTab {
  if (b.status === 'Cancelled' || b.status === 'Expired') return 'cancelled';
  if (b.status === 'Completed' || b.end < today) return 'past';
  return 'active';
}
