import { useEffect, useState } from 'react';
import { Compass } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useRouteError } from 'react-router';
import { ButtonLink } from '@/components/ui/Button';
import { ErrorState } from '@/components/ErrorState';

/** Экран, который появится на одном из следующих этапов Ф-2…Ф-8. */
export function SoonPage({ dark }: { dark?: boolean }) {
  const { t } = useTranslation();
  return (
    <div className={dark ? '' : 'mx-auto w-full max-w-7xl px-6 xl:px-12 py-section'}>
      <div className={`flex max-w-3xl flex-col items-start gap-4 rounded-pill border p-8 ${dark ? 'border-dark-outline-variant bg-dark-surface-container-low' : 'border-white/20 bg-white/10'}`}>
        <Compass className="size-8 text-ice-blue" strokeWidth={1.75} aria-hidden />
        <h1 className="font-headline text-headline-md uppercase">{t('pages.soon')}</h1>
        <p className="font-body text-body-lg text-sky-light">{t('pages.soonText')}</p>
        <ButtonLink to="/">{t('pages.toHome')}</ButtonLink>
      </div>
    </div>
  );
}

/**
 * Сбой при открытии страницы. Обычно не скачался её код: пропала сеть или после выкладки старых файлов уже нет.
 * Тогда один раз перезагружаем адрес, иначе — понятная ошибка с «Повторить» вместо английской заглушки роутера.
 */
export function RouteError() {
  const error = useRouteError();
  // Сбой скачивания модуля — TypeError; повторная перезагрузка того же адреса не зацикливается.
  const [reload] = useState(() => error instanceof TypeError && sessionStorage.getItem('reloaded') !== location.href);
  useEffect(() => {
    if (!reload) return;
    sessionStorage.setItem('reloaded', location.href);
    location.reload();
  }, [reload]);
  return reload ? null : (
    <div className="lost-route">
      <ErrorState error={error} onRetry={() => location.reload()} />
    </div>
  );
}

export function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <div className="lost-route">
      <Compass aria-hidden size={48}/>
      <h1 className="font-headline text-headline-lg uppercase">{t('pages.lost')}</h1>
      <p className="mt-3 max-w-prose font-body text-body-lg text-sky-light">{t('pages.notFoundText')}</p>
      <div className="mt-6 flex gap-3"><ButtonLink to="/">{t('pages.toHome')}</ButtonLink><ButtonLink variant="secondary" to="/tours">
        {t('nav.tours')}
      </ButtonLink></div>
    </div>
  );
}
