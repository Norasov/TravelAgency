import { useQuery } from '@tanstack/react-query';
import { getData, postData } from './client';
import { clearToken, setToken, useToken } from '@/lib/token';
import { queryClient } from './queryClient';

export type Role = 'Admin' | 'Manager' | 'Client' | 'Partner';
export type PartnerType = 'Guide' | 'TourOperator' | 'GuesthouseOwner';
export const PARTNER_TYPES: PartnerType[] = ['Guide', 'TourOperator', 'GuesthouseOwner'];

/** GET /auth/me: кто вошёл. Роли — из токена на сервере, тело запроса их не задаёт. */
export interface CurrentUser {
  id: string;
  email: string;
  fullName: string;
  firstName?: string | null;
  lastName?: string | null;
  middleName?: string | null;
  phone?: string | null;
  isActive: boolean;
  roles: Role[];
  clientId?: string | null;
  partnerId?: string | null;
  partnerStatus?: 'Pending' | 'Approved' | 'Blocked' | null;
  preferredLanguage?: string | null;
  displayCurrency?: string | null;
}

export interface AuthResult {
  token: string;
  expiresAt: string;
  user: CurrentUser;
}

const ME = ['auth', 'me'] as const;

/** Текущий пользователь; без токена запроса нет. */
export function useMe() {
  const token = useToken((s) => s.token);
  return useQuery({
    queryKey: [...ME, token],
    queryFn: () => getData<CurrentUser>('/auth/me'),
    enabled: Boolean(token),
    staleTime: 5 * 60_000,
    retry: false,
  });
}

/** Сохраняет токен и сразу кладёт пользователя в кеш, чтобы шапка не мигала. */
export function startSession(result: AuthResult) {
  setToken(result.token);
  queryClient.setQueryData([...ME, result.token], result.user);
}

export function endSession() {
  clearToken();
  queryClient.removeQueries({ queryKey: ME });
}

export async function authRequest(url: string, body: unknown) {
  const res = await postData<AuthResult>(url, body);
  startSession(res.data!);
  return res.data!;
}

/** Куда вести после входа: кабинет по роли. */
export function homeFor(user: Pick<CurrentUser, 'roles'>): string {
  if (user.roles.includes('Admin') || user.roles.includes('Manager')) return '/staff';
  if (user.roles.includes('Partner')) return '/partner';
  return '/account/bookings';
}

/** returnTo только внутри сайта: «/…», но не «//чужой-сайт» (защита от открытого перенаправления). */
export function safeReturnTo(value: string | null): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return null;
  return value;
}
