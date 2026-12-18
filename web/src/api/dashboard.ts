import { useQuery } from '@tanstack/react-query';
import { getData, type Schemas } from './client';

export type StaffDashboard = Schemas['StaffDashboardDto'];
export type PartnerDashboard = Schemas['PartnerDashboardDto'];
export type DashboardBooking = Schemas['DashboardBookingDto'];

export const useStaffDashboard = () => useQuery({
  queryKey: ['dashboard', 'staff'],
  queryFn: () => getData<StaffDashboard>('/dashboard/staff'),
});

export const usePartnerDashboard = (enabled: boolean) => useQuery({
  queryKey: ['dashboard', 'partner'],
  queryFn: () => getData<PartnerDashboard>('/partners/me/dashboard'),
  enabled,
});
