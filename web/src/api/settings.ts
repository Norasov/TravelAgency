import { useQuery } from '@tanstack/react-query';
import { getData } from './client';

export interface PublicSettings {
  phone: string | null;
  whatsApp: string | null;
  telegram: string | null;
  email: string | null;
  address: string | null;
  workingHours: string | null;
}

export function usePublicSettings() {
  return useQuery({ queryKey: ['settings', 'public'], queryFn: () => getData<PublicSettings>('/settings/public'), staleTime: 10 * 60_000 });
}
