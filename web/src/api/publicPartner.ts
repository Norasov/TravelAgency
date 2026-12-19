import { useQuery } from '@tanstack/react-query';
import { getData, type Schemas } from './client';

export type PublicPartner = Schemas['PublicPartnerDto'];

export const usePublicPartner = (id: string) => useQuery({
  queryKey: ['partner', 'public', id],
  queryFn: () => getData<PublicPartner>(`/partners/${id}/public`),
  enabled: Boolean(id),
});
