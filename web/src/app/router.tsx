import { createBrowserRouter } from 'react-router';
import { loadSection } from '@/i18n';
import { PublicLayout } from '@/layouts/PublicLayout';
import { HomePage } from '@/features/home/HomePage';
import { NotFoundPage, SoonPage } from '@/features/common/pages';

const soonPublic = ['stays', 'stays/:id', 'login', 'register', 'partners/join', 'forgot-password', 'reset-password', 'about', 'terms'];

// Страницы каталога грузятся отдельно: на главной их код не нужен (ТЗ 8.2 — публичный JS до 200 КБ).
const tourPages = {
  catalog: async () => (await import('@/features/tours/CatalogPage')).CatalogPage,
  tour: async () => (await import('@/features/tours/TourPage')).TourPage,
  destination: async () => (await import('@/features/tours/DestinationPage')).DestinationPage,
};
const tours = (name: keyof typeof tourPages, props?: { weekend?: boolean }) => ({
  lazy: async () => {
    const [loaded] = await Promise.all([tourPages[name](), loadSection('tours')]);
    const Page = loaded as React.ComponentType<{ weekend?: boolean }>;
    return { Component: () => <Page {...props} /> };
  },
});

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
      { path: 'tours', ...tours('catalog') },
      { path: 'weekend', ...tours('catalog', { weekend: true }) },
      { path: 'tours/:id', ...tours('tour') },
      { path: 'destinations/:id', ...tours('destination') },
      ...soonPublic.map((path) => ({ path, element: <SoonPage /> })),
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  { path: 'account', ...cabinet('AccountLayout') },
  { path: 'staff', ...cabinet('StaffLayout') },
  { path: 'admin', ...cabinet('StaffLayout') },
  { path: 'partner', ...cabinet('PartnerLayout') },
]);
