import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { api, getData, getPaged, postData, type Envelope, type Schemas } from './client';
import { queryClient } from './queryClient';

/** Панель администратора (Э-5.1…5.7): всё под ['admin'], после записи список перечитывается. */
export type StaffUser = Schemas['UserDto'];
export type StaffInput = Schemas['CreateStaffDto'];
export type Partner = Schemas['PartnerDto'];
export type PartnerStatus = Schemas['PartnerStatus'];
export type Payout = Schemas['PartnerPayoutDto'];
export type Currency = Schemas['CurrencyDto'];
export type Moderation = Schemas['ModerationDto'];
export type PendingModerationItem = Schemas['PendingModerationItemDto'];
export type SalesReport = Schemas['SalesReportDto'];
export type TopReport = Schemas['TopReportDto'];
export type ManagerSales = Schemas['ManagerSalesDto'];
export type PartnerReportItem = Schemas['PartnerReportItemDto'];
export type DomesticReport = Schemas['DomesticReportDto'];

export const ADMIN_PAGE_SIZE = 20;
export const refreshAdmin = () => queryClient.invalidateQueries({ queryKey: ['admin'] });

export function useUsers(q: { search?: string; role?: string; active?: string; page: number }) {
  return useQuery({
    queryKey: ['admin', 'users', q],
    queryFn: ({ signal }) =>
      getPaged<StaffUser>('/users', {
        Search: q.search || undefined,
        Role: q.role || undefined,
        IsActive: q.active === undefined ? undefined : q.active === '1',
        PageNumber: q.page,
        PageSize: ADMIN_PAGE_SIZE,
      }, signal),
    placeholderData: keepPreviousData,
  });
}
export const createStaff = (body: StaffInput) => postData<StaffUser>('/users', body);
export async function setUserActive(id: string, isActive: boolean) {
  const { data } = await api.patch<Envelope<StaffUser>>(`/users/${id}/status`, { isActive });
  return data;
}

export function usePartners(q: { status?: string; type?: string; search?: string; page: number }) {
  return useQuery({
    queryKey: ['admin', 'partners', q],
    queryFn: ({ signal }) =>
      getPaged<Partner>('/partners', { Status: q.status || undefined, Type: q.type || undefined, Search: q.search || undefined, PageNumber: q.page, PageSize: ADMIN_PAGE_SIZE }, signal),
    placeholderData: keepPreviousData,
  });
}
export async function setPartnerStatus(id: string, status: PartnerStatus, commissionPercent?: number) {
  const { data } = await api.patch<Envelope<Partner>>(`/partners/${id}/status`, { status, commissionPercent });
  return data;
}

export async function moderate(kind: 'tour' | 'stay', id: string, body: Moderation) {
  const { data } = await api.patch<Envelope<unknown>>(`/${kind === 'tour' ? 'tours' : 'guesthouses'}/${id}/moderation`, body);
  return data;
}

export function usePendingModeration(kind: 'tour' | 'stay', page: number) {
  return useQuery({
    queryKey: ['admin', 'moderation', kind, page],
    queryFn: ({ signal }) => getPaged<PendingModerationItem>(`/${kind === 'tour' ? 'tours' : 'guesthouses'}/pending`,
      { PageNumber: page, PageSize: ADMIN_PAGE_SIZE }, signal),
    placeholderData: keepPreviousData,
  });
}

export function usePayouts(q: { status?: string; page: number }) {
  return useQuery({
    queryKey: ['admin', 'payouts', q],
    queryFn: () => getPaged<Payout>('/payouts', { Status: q.status || undefined, PageNumber: q.page, PageSize: ADMIN_PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });
}
export async function markPaid(id: string) {
  const { data } = await api.patch<Envelope<Payout>>(`/payouts/${id}/paid`);
  return data;
}

/** Курсы читаются без входа — их показывает и рабочий стол менеджера (ФФ-5.4). */
export function useRates() {
  return useQuery({ queryKey: ['admin', 'currencies'], queryFn: () => getData<Currency[]>('/currencies'), staleTime: 60_000 });
}
const STALE_MS = 48 * 3600_000;
/** Курс старше 48 часов (ФТ-14.6): сервер помечает IsStale, а ещё проверяем по дате, если страница открыта давно. */
export const isStale = (c: Currency, now: number) => c.code !== 'TJS' && Boolean(c.isStale || now - new Date(c.updatedAt!).getTime() > STALE_MS);
export async function updateRate(code: string, rateToTjs: number) {
  const { data } = await api.put<Envelope<Currency>>(`/currencies/${code}/rate`, { rateToTjs });
  return data;
}

export interface Period {
  from: string;
  to: string;
}
const report = <T>(name: string, p: Period) => ({
  queryKey: ['admin', 'reports', name, p.from, p.to],
  queryFn: () => getData<T>(`/reports/${name}`, { From: p.from, To: p.to }),
  placeholderData: keepPreviousData,
});
export const useSales = (p: Period) => useQuery(report<SalesReport>('sales', p));
export const useTop = (p: Period) => useQuery(report<TopReport>('top-destinations', p));
export const useManagers = (p: Period) => useQuery(report<ManagerSales[]>('managers', p));
export const usePartnerReport = (p: Period) => useQuery(report<PartnerReportItem[]>('partners', p));
export const useDomestic = (p: Period) => useQuery(report<DomesticReport>('domestic', p));

/** Справочники: чтение открытое, запись — только администратору. */
export type DictKind = 'countries' | 'destinations' | 'hotels' | 'meal-plans' | 'room-types' | 'extra-services';
export function useDict<T>(kind: DictKind) {
  return useQuery({ queryKey: ['admin', 'dict', kind], queryFn: () => getData<T[]>(`/${kind}`) });
}
/** Одна запись на нужном языке: справочники отдают Name по Accept-Language, отдельного поля EN в ответе нет. */
export const getDictItem = async <T>(kind: DictKind, id: string, lang: 'ru' | 'en' | 'tg') =>
  (await api.get<Envelope<T>>(`/${kind}/${id}`, { headers: { 'Accept-Language': lang } })).data.data as T;
export async function saveDict(kind: DictKind, id: string | undefined, body: unknown) {
  const { data } = id ? await api.put<Envelope<unknown>>(`/${kind}/${id}`, body) : await api.post<Envelope<unknown>>(`/${kind}`, body);
  return data;
}
export async function deleteDict(kind: DictKind, id: string) {
  const { data } = await api.delete<Envelope<unknown>>(`/${kind}/${id}`);
  return data;
}
