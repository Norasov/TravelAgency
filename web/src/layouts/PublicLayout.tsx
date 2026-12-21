import { lazy, Suspense } from 'react';
import { Outlet, ScrollRestoration, useLocation } from 'react-router';
import { Header } from '@/components/layout/Header';
const Footer = lazy(() => import('@/components/layout/Footer').then((m) => ({ default: m.Footer })));

const AuthScene = lazy(() => import('./AuthScene'));
export function PublicLayout() {
  const { pathname } = useLocation();
  const auth = ['/login', '/register', '/partners/join', '/forgot-password', '/reset-password'].includes(pathname);
  return (
    <div className={auth ? 'lake-auth' : 'lake-site flex min-h-screen flex-col text-on-lapis'}>
      {auth && (
        <Suspense fallback={null}>
          <AuthScene />
        </Suspense>
      )}
      <Header />
      <main data-page={pathname.split('/')[1] || 'home'} id="main" className="flex-1" tabIndex={-1}>
        <Outlet />
      </main>
      {!auth && (
        <Suspense fallback={<div className="h-[73px]" />}>
          <Footer />
        </Suspense>
      )}
      <ScrollRestoration />
    </div>
  );
}
