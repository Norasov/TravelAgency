import { lazy, Suspense } from 'react';
import { Outlet, ScrollRestoration, useLocation } from 'react-router';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';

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
      <main id="main" className="flex-1" tabIndex={-1}>
        <Outlet />
      </main>
      {!auth && <Footer />}
      <ScrollRestoration />
    </div>
  );
}
