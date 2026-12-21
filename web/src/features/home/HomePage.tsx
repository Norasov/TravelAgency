import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SearchPill } from '@/components/SearchPill';

import { StepCard } from '@/components/cards/StepCard';
import { WeekendBand } from './WeekendBand';
import { StaysBand } from './StaysBand';
// Форма с библиотекой телефонов (~90 КБ) — внизу страницы и грузится, только когда до неё долистали (ТЗ 8.2: публичный JS до 200 КБ).
const CustomRouteForm = lazy(() => import('./CustomRouteForm').then((m) => ({ default: m.CustomRouteForm })));

const AltitudeProfile = lazy(() => import('@/components/AltitudeProfile').then((m) => ({ default: m.AltitudeProfile })));
const rise = (step: number) => ({ style: { '--rise-step': step } as React.CSSProperties });

function Hero() {
  const { t } = useTranslation();
  return (
    <section className="lake-hero">
      <img src="/lake/1.webp" alt="" fetchPriority="high" />
      <h1 {...rise(0)} className="rise-in">
        {t('hero.title')} <em>{t('lake.country')}</em>
      </h1>
      <p {...rise(1)} className="rise-in">
        {t('hero.subtitle')}
      </p>
      <div className="rise-in" {...rise(2)}>
        <SearchPill />
      </div>
    </section>
  );
}

function StepsBand() {
  const { t } = useTranslation();
  return (
    <section className="booking-steps" aria-labelledby="steps-title">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-6 xl:px-12">
        <h2 id="steps-title" className="font-headline text-headline-lg uppercase text-on-lapis">
          {t('steps.title')}
        </h2>
        <ol className="grid grid-cols-3 gap-4 xl:gap-6">
          {[1, 2, 3].map((n) => (
            <StepCard key={n} number={n} title={t(`steps.s${n}Title`)} text={t(`steps.s${n}Text`)} />
          ))}
        </ol>
      </div>
    </section>
  );
}

function CustomRouteBand() {
  const { t } = useTranslation();
  return (
    <section id="custom-route" aria-labelledby="custom-route-title">
      <div className="route-box">
        <svg aria-hidden="true" viewBox="0 0 800 320" fill="none" stroke="currentColor">
          <path d="M0 290 L140 160 L250 220 L390 80 L530 190 L660 55 L800 210" strokeWidth="1.5" />
          <path d="M0 315 L170 205 L290 250 L430 125 L560 225 L695 105 L800 245" />
        </svg>
        <div className="route-copy">
          <span>{t('customRoute.kicker')}</span>
          <h2 id="custom-route-title">{t('customRoute.title')}</h2>
          <p>{t('customRoute.text')}</p>
        </div>
        <RouteFormWhenNear />
      </div>
    </section>
  );
}

/** Заглушка той же высоты, пока до формы не меньше 600 px прокрутки: вёрстка не сдвигается, когда форма появится. */
function RouteFormWhenNear() {
  const [near, setNear] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (near || !ref.current) return;
    const observer = new IntersectionObserver(([entry]) => entry?.isIntersecting && setNear(true), { rootMargin: '600px' });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [near]);
  const placeholder = <div ref={ref} className="h-[224px]" />;
  if (!near) return placeholder;
  return (
    <Suspense fallback={placeholder}>
      <CustomRouteForm />
    </Suspense>
  );
}

export function HomePage() {
  return (
    <>
      <Hero />
      <WeekendBand />
      <StaysBand />
      <Suspense fallback={<div className="h-[520px]" />}>
        <AltitudeProfile />
      </Suspense>
      <StepsBand />
      <CustomRouteBand />
    </>
  );
}
