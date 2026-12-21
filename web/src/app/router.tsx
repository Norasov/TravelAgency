import { createBrowserRouter, Navigate, type RouteObject } from 'react-router';
import { loadSection } from '@/i18n';
import { PublicLayout } from '@/layouts/PublicLayout';
import { HomePage } from '@/features/home/HomePage';
import { NotFoundPage, RouteError, SoonPage } from '@/features/common/pages';

const publicInfo = (name: 'AboutPage' | 'TermsPage') => ({
  lazy: async () => ({ Component: (await import('@/features/common/PublicInfoPages'))[name] }),
});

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

// Гостевые дома, бронь и «Мои брони»: им нужны тексты каталога и калькулятора (tours) и свои (booking, stays).
const bookingPages = {
  overview:async () => (await import('@/features/account/OverviewPage')).OverviewPage,
  book: async () => (await import('@/features/booking/BookTourPage')).BookTourPage,
  list: async () => (await import('@/features/account/MyBookingsPage')).MyBookingsPage,
  details: async () => (await import('@/features/account/BookingPage')).BookingPage,
  stays: async () => (await import('@/features/stays/StaysPage')).StaysPage,
  stay: async () => (await import('@/features/stays/StayPage')).StayPage,
  bookStay: async () => (await import('@/features/booking/BookStayPage')).BookStayPage,
  stayDetails: async () => (await import('@/features/account/StayBookingPage')).StayBookingPage,
};
const booking = (name: keyof typeof bookingPages) => ({
  lazy: async () => {
    const [Component] = await Promise.all([bookingPages[name](), loadSection('tours'), loadSection('booking'), loadSection('stays')]);
    return { Component };
  },
});

// Панель менеджера: свои тексты (staff) и тексты брони, калькулятора и домов, которые она переиспользует.
const staffPages = {
  tourRequests: async () => (await import('@/features/staff/TourRequestsPage')).TourRequestsPage,
  desk: async () => (await import('@/features/staff/DeskPage')).DeskPage,
  clients: async () => (await import('@/features/staff/ClientsPage')).ClientsPage,
  client: async () => (await import('@/features/staff/ClientsPage')).ClientPage,
  tours: async () => (await import('@/features/staff/ToursPages')).ToursPage,
  tour: async () => (await import('@/features/staff/ToursPages')).TourEditorPage,
  departures: async () => (await import('@/features/staff/ReportsPages')).DeparturesPage,
  debtors: async () => (await import('@/features/staff/ReportsPages')).DebtorsPage,
  stayOccupancy: async () => (await import('@/features/staff/ReportsPages')).StayOccupancyPage,
  newBooking: async () => (await import('@/features/staff/NewBookingPage')).NewBookingPage,
  bookings: async () => {
    const { BookingsPage } = await import('@/features/staff/BookingsPage');
    return () => <BookingsPage kind="tour" />;
  },
  stayBookings: async () => {
    const { BookingsPage } = await import('@/features/staff/BookingsPage');
    return () => <BookingsPage kind="stay" />;
  },
};
const staff = (name: keyof typeof staffPages) => ({
  lazy: async () => {
    const [Component] = await Promise.all([staffPages[name](), loadSection('staff'), loadSection('booking'), loadSection('tours'), loadSection('stays')]);
    return { Component };
  },
});

// Панель администратора (Э-5.1…5.7): свои тексты (admin) плюс тексты панели менеджера и кабинета партнёра.
const adminPages = {
  users: async () => (await import('@/features/admin/AdminPages')).UsersPage,
  partners: async () => (await import('@/features/admin/AdminPages')).PartnersPage,
  payouts: async () => (await import('@/features/admin/AdminPages')).PayoutsPage,
  currencies: async () => (await import('@/features/admin/AdminPages')).CurrenciesPage,
  moderation: async () => (await import('@/features/admin/ModerationPage')).ModerationPage,
  dictionaries: async () => (await import('@/features/admin/DictionariesPage')).DictionariesPage,
  reports: async () => (await import('@/features/admin/ReportsPage')).ReportsPage,
};
const admin = (name: keyof typeof adminPages) => ({
  lazy: async () => {
    const [Component] = await Promise.all([adminPages[name](), loadSection('admin'), loadSection('partner'), loadSection('staff'), loadSection('booking'), loadSection('tours'), loadSection('stays')]);
    return { Component };
  },
});

// Кабинет партнёра: свои тексты (partner) и тексты панели менеджера — редактор тура и таблицы общие.
const partnerPages = {
  home: async () => (await import('@/features/partner/PartnerPages')).PartnerHomePage,
  tours: async () => (await import('@/features/partner/PartnerPages')).PartnerToursPage,
  tour: async () => {
    const { TourEditorPage } = await import('@/features/staff/ToursPages');
    return () => <TourEditorPage partner />;
  },
  stays: async () => (await import('@/features/partner/StayPages')).PartnerStaysPage,
  stay: async () => (await import('@/features/partner/StayPages')).StayEditorPage,
  calendar: async () => (await import('@/features/partner/CalendarPage')).CalendarPage,
  bookings: async () => (await import('@/features/partner/PartnerPages')).PartnerBookingsPage,
  payouts: async () => (await import('@/features/partner/PartnerPages')).PartnerPayoutsPage,
  profile: async () => (await import('@/features/partner/PartnerPages')).PartnerProfilePage,
};
const partner = (name: keyof typeof partnerPages) => ({
  lazy: async () => {
    const [Component] = await Promise.all([partnerPages[name](), loadSection('partner'), loadSection('staff'), loadSection('booking'), loadSection('tours'), loadSection('stays'), ...(name === 'profile' ? [loadSection('auth')] : [])]);
    return { Component };
  },
});

// Кабинеты грузятся отдельно и только тем, кто в них заходит: турист их код не скачивает (ТЗ 8.2).
const cabinet = (name: 'AccountLayout' | 'StaffLayout' | 'PartnerLayout' | 'AdminLayout', pages: RouteObject[] = []) => ({
  errorElement: <RouteError />,
  lazy: async () => {
    const [layouts] = await Promise.all([import('@/layouts/CabinetLayout'), loadSection('cabinet')]);
    return { Component: layouts[name] };
  },
  children: [
    ...pages,
    ...(pages.some((p) => p.index) ? [] : [{ index: true, element: <SoonPage dark /> }]),
    { path: '*', element: <SoonPage dark /> },
  ],
});

/** Карта экранов из раздела 4 ТЗ. Экраны следующих этапов пока показывают «Раздел появится». */
export const createAppRouter = () => createBrowserRouter([
  {
    element: <PublicLayout />,
    // Ошибка страницы показывается внутри шапки и подвала.
    children: [{ errorElement: <RouteError />, children: [
      { index: true, element: <HomePage /> },
      { path: 'tours', ...tours('catalog') },
      { path: 'weekend', ...tours('catalog', { weekend: true }) },
      { path: 'tours/:id', ...tours('tour') },
      { path: 'destinations/:id', ...tours('destination') },
      { path: 'favorites', lazy: async () => ({ Component: (await import('@/features/account/SavedPage')).SavedPage }) },
      { path: 'login', ...auth('login') },
      { path: 'register', ...auth('register') },
      { path: 'partners/join', ...auth('partner') },
      { path: 'partners/:id', lazy: async () => ({ Component: (await import('@/features/partner/PublicPartnerPage')).PublicPartnerPage }) },
      { path: 'forgot-password', ...auth('forgot') },
      { path: 'reset-password', ...auth('reset') },
      { path: 'stays', ...booking('stays') },
      { path: 'stays/:id', ...booking('stay') },
      { path: 'book/tour/:departureId', ...booking('book') },
      { path: 'book/stay/:roomId', ...booking('bookStay') },
      { path: 'about', ...publicInfo('AboutPage') },
      { path: 'terms', ...publicInfo('TermsPage') },
      { path: '*', element: <NotFoundPage /> },
    ] }],
  },
  {
    path: 'account',
    ...cabinet('AccountLayout', [
      { index: true, element: <Navigate to="bookings" replace /> },
      { path:'overview', ...booking('overview') },
      { path: 'bookings', ...booking('list') },
      { path: 'bookings/:id', ...booking('details') },
      { path: 'bookings/stay/:id', ...booking('stayDetails') },
      { path: 'profile', ...auth('profile') },
    ]),
  },
  {
    path: 'staff',
    ...cabinet('StaffLayout', [
      { index: true, ...staff('desk') },
      { path: 'clients', ...staff('clients') },
      { path: 'tour-requests', ...staff('tourRequests') },
      { path: 'clients/:id', ...staff('client') },
      { path: 'tours', ...staff('tours') },
      { path: 'tours/:id', ...staff('tour') },
      { path: 'departures', ...staff('departures') },
      { path: 'bookings', ...staff('bookings') },
      { path: 'bookings/new', ...staff('newBooking') },
      { path: 'bookings/:id', ...staff('bookings') },
      { path: 'stay-bookings', ...staff('stayBookings') },
      { path: 'stay-bookings/:id', ...staff('stayBookings') },
      { path: 'debtors', ...staff('debtors') },
      { path: 'stay-occupancy', ...staff('stayOccupancy') },
    ]),
  },
  {
    path: 'admin',
    ...cabinet('AdminLayout', [
      { index: true, element: <Navigate to="/admin/users" replace /> },
      ...(Object.keys(adminPages) as (keyof typeof adminPages)[]).map((name) => ({ path: name, ...admin(name) })),
    ]),
  },
  {
    path: 'partner',
    ...cabinet('PartnerLayout', [
      { index: true, ...partner('home') },
      { path: 'tours', ...partner('tours') },
      { path: 'tours/:id', ...partner('tour') },
      { path: 'stays', ...partner('stays') },
      { path: 'stays/:id', ...partner('stay') },
      { path: 'stays/:id/calendar', ...partner('calendar') },
      { path: 'bookings', ...partner('bookings') },
      { path: 'payouts', ...partner('payouts') },
      { path: 'profile', ...partner('profile') },
    ]),
  },
]);
