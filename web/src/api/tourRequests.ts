import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { api, getPaged, type Envelope } from './client';
import { queryClient } from './queryClient';

export type TourRequestStatus = 'New' | 'Contacted' | 'Closed';
export interface TourRequest {
  id: string;
  name: string;
  phone: string;
  dateFrom?: string | null;
  dateTo?: string | null;
  wishes?: string | null;
  language: 'ru' | 'tg' | 'en';
  status: TourRequestStatus;
  createdAt: string;
}

export const useTourRequests = (page: number, status?: string) => useQuery({
  queryKey: ['staff', 'tour-requests', page, status],
  queryFn: ({ signal }) => getPaged<TourRequest>('/tour-requests', { pageNumber: page, pageSize: 20, status: status || undefined }, signal),
  placeholderData: keepPreviousData,
});

export const useChangeTourRequestStatus = () => useMutation({
  mutationFn: async ({ id, status }: { id: string; status: TourRequestStatus }) => {
    const { data } = await api.patch<Envelope<TourRequest>>(`/tour-requests/${id}/status`, { status });
    return data.data;
  },
  onSuccess: () => {
    void queryClient.invalidateQueries({ queryKey: ['staff', 'tour-requests'] });
    void queryClient.invalidateQueries({ queryKey: ['dashboard', 'staff'] });
  },
});
