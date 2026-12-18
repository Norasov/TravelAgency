import axios, { AxiosError } from 'axios';
import { usePrefs } from '@/lib/prefs';
import { getToken, clearToken } from '@/lib/token';
import type { components } from './schema';

export type Schemas = components['schemas'];

/** Конверт ответа backend (ТЗ 1.4). */
export interface Envelope<T> {
  success: boolean;
  code: number;
  message: string;
  data?: T | null;
  errors?: string[];
}

export interface Paged<T> extends Envelope<T[]> {
  pageNumber: number;
  pageSize: number;
  totalRecords: number;
  totalPages: number;
}

/** Ошибка запроса в понятном интерфейсу виде (ТЗ 6.3). */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly errors: string[] = [],
  ) {
    super(message);
  }

  /** Нет связи с сервером: ответа не было вовсе (ТЗ 7.4). */
  get isNetwork() {
    return this.status === 0;
  }
}

export const api = axios.create({ baseURL: '/api/v1', timeout: 20_000 });

api.interceptors.request.use((config) => {
  // Запрос может сам попросить язык: редакторы читают русскую и английскую версии одной записи.
  if (!config.headers.has('Accept-Language')) config.headers.set('Accept-Language', usePrefs.getState().language);
  const token = getToken();
  if (token) config.headers.set('Authorization', `Bearer ${token}`);
  return config;
});

api.interceptors.response.use(
  (r) => r,
  (error: AxiosError<Envelope<unknown>>) => {
    const status = error.response?.status ?? 0;
    if (status === 401) clearToken();
    const body = error.response?.data;
    return Promise.reject(new ApiError(status, body?.message ?? error.message, body?.errors ?? []));
  },
);

export async function getData<T>(url: string, params?: object): Promise<T> {
  const { data } = await api.get<Envelope<T>>(url, { params });
  return data.data as T;
}

/** signal из TanStack Query отменяет устаревший запрос, когда пользователь печатает дальше (ТЗ 8.2). */
export async function getPaged<T>(url: string, params?: object, signal?: AbortSignal): Promise<Paged<T>> {
  const { data } = await api.get<Paged<T>>(url, { params, signal });
  return data;
}

export async function postData<T>(url: string, body: unknown): Promise<Envelope<T>> {
  const { data } = await api.post<Envelope<T>>(url, body);
  return data;
}
