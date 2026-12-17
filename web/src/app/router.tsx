import { createBrowserRouter, type RouteObject } from 'react-router';
import { loadSection } from '@/i18n';
import { PublicLayout } from '@/layouts/PublicLayout';
import { HomePage } from '@/features/home/HomePage';
import { NotFoundPage, SoonPage } from '@/features/common/pages';

const soonPublic = ['stays', 'stays/:id', 'about', 'terms'];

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

// Вход, регистрация, сброс пароля и профиль — тоже отдельно, вместе со своими текстами.
const authPages = {
  login: async () => (await import('@/features/auth/LoginPage')).LoginPage,
  register: async () => (await import('@/features/auth/RegisterPage')).RegisterPage,
  partner: async () => (await import('@/features/auth/PartnerJoinPage')).PartnerJoinPage,
  forgot: async () => (await import('@/features/auth/PasswordPages')).ForgotPasswordPage,
  reset: async () => (await import('@/features/auth/PasswordPages')).ResetPasswordPage,
  profile: async () => (await import('@/features/account/ProfilePage')).ProfilePage,
};
const auth = (name: keyof typeof authPages) => ({
  lazy: async () => {
    const [Component] = await Promise.all([authPages[name](), loadSection('auth')]);
    return { Component };
  },
});

// Кабинеты грузятся отдельно и только тем, кто в них заходит: турист их код не скачивает (ТЗ 8.2).
const cabinet = (name: 'AccountLayout' | 'StaffLayout' | 'PartnerLayout', pages: RouteObject[] = []) => ({
  lazy: async () => {
    const [layouts] = await Promise.all([import('@/layouts/CabinetLayout'), loadSection('cabinet')]);
    return { Component: layouts[name] };
  },
  children: [
    ...pages,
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
      { path: 'login', ...auth('login') },
      { path: 'register', ...auth('register') },
      { path: 'partners/join', ...auth('partner') },
      { path: 'forgot-password', ...auth('forgot') },
      { path: 'reset-password', ...auth('reset') },
      ...soonPublic.map((path) => ({ path, element: <SoonPage /> })),
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  { path: 'account', ...cabinet('AccountLayout', [{ path: 'profile', ...auth('profile') }]) },
  { path: 'staff', ...cabinet('StaffLayout') },
  { path: 'admin', ...cabinet('StaffLayout') },
  { path: 'partner', ...cabinet('PartnerLayout') },
]);
