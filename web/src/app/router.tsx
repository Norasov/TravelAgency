import { createBrowserRouter } from 'react-router';
import { PublicLayout } from '@/layouts/PublicLayout';
import { HomePage } from '@/features/home/HomePage';
import { NotFoundPage, SoonPage } from '@/features/common/pages';

const soonPublic = ['tours', 'tours/:id', 'weekend', 'destinations/:id', 'stays', 'stays/:id', 'login', 'register', 'partners/join', 'forgot-password', 'reset-password', 'about', 'terms'];

// Кабинеты грузятся отдельно и только тем, кто в них заходит: турист их код не скачивает (ТЗ 8.2).
const cabinet = (name: 'AccountLayout' | 'StaffLayout' | 'PartnerLayout') => ({
  lazy: async () => ({ Component: (await import('@/layouts/CabinetLayout'))[name] }),
  children: [
    { index: true, element: <SoonPage dark /> },
    { path: '*', element: <SoonPage dark /> },
  ],
});

/** Карта экранов из раздела 4 ТЗ. Экраны следующих этапов пока показывают «Раздел появится». */
export const router = createBrowserRouter([
  {
    element: <PublicLayout />,
    children: [
      { index: true, element: <HomePage /> },
      ...soonPublic.map((path) => ({ path, element: <SoonPage /> })),
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  { path: 'account', ...cabinet('AccountLayout') },
  { path: 'staff', ...cabinet('StaffLayout') },
  { path: 'admin', ...cabinet('StaffLayout') },
  { path: 'partner', ...cabinet('PartnerLayout') },
]);
