import { Outlet, ScrollRestoration } from 'react-router';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';

/** Публичная часть: шапка, цветные полосы со светлыми карточками, подвал (ТЗ 11.4). */
export function PublicLayout() {
  return (
    <div className="flex min-h-screen flex-col bg-lapis text-on-lapis">
      <Header />
      {/* Не меньше экрана: пока страница грузится, подвал не стоит на виду и не «прыгает» вниз (CLS, ТЗ 8.2). */}
      <main id="main" className="min-h-screen flex-1" tabIndex={-1}>
        <Outlet />
      </main>
      <Footer />
      <ScrollRestoration />
    </div>
  );
}
