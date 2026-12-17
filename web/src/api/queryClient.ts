import { QueryClient } from '@tanstack/react-query';
import { ApiError } from './client';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Чтение повторяется автоматически до 2 раз, но не при 4xx (ТЗ 6.3).
      retry: (count, error) => count < 2 && (!(error instanceof ApiError) || error.isNetwork || error.status >= 500),
      staleTime: 60_000,
      refetchOnWindowFocus: false,
    },
    // Запись (бронь, оплата) никогда не повторяется сама.
    mutations: { retry: false },
  },
});
