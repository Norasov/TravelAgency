import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SearchPill } from '@/components/SearchPill';
import { AltitudeProfile } from '@/components/AltitudeProfile';
import { StepCard } from '@/components/cards/StepCard';
import { WeekendBand } from './WeekendBand';
import { StaysBand } from './StaysBand';
// Форма с библиотекой телефонов (~90 КБ) — внизу страницы и грузится, только когда до неё долистали (ТЗ 8.2: публичный JS до 200 КБ).
const CustomRouteForm = lazy(() => import('./CustomRouteForm').then((m) => ({ default: m.CustomRouteForm })));

const rise = (step: number) => ({ style: { '--rise-step': step } as React.CSSProperties });

function Hero() {
  const { t } = useTranslation();
  return (
    <section className="relative overflow-hidden bg-lapis text-on-lapis">
      {/* Ссылка Stitch на фото закрылась входом в Google; своё фото первого экрана — public/hero.webp (решение 159). */}
      <div className="relative mx-auto flex w-full max-w-7xl flex-col gap-10 px-6 xl:px-12 py-16">
        <div className="flex min-w-0 max-w-5xl flex-col gap-5">
          <h1 {...rise(0)} className="rise-in text-balance font-headline text-display-lg uppercase tracking-tight text-on-lapis">
            {t('hero.title')}
          </h1>
          <p {...rise(1)} className="rise-in max-w-prose text-pretty font-body text-body-lg text-ice-blue">
            {t('hero.subtitle')}
          </p>
        </div>
        <div className="rise-in" {...rise(2)}>
          <SearchPill />
        </div>
        <div className="rise-in" {...rise(3)}>
          <AltitudeProfile />
        </div>
      </div>
    </section>
  );
}

function StepsBand() {
  const { t } = useTranslation();
  return (
    <section className="bg-lapis py-section text-on-lapis" aria-labelledby="steps-title">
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
    <section id="custom-route" className="bg-gradient-to-r from-lake to-lapis py-section text-on-lake" aria-labelledby="custom-route-title">
      <div className="mx-auto grid w-full max-w-7xl grid-cols-12 items-center gap-6 px-6 xl:gap-8 xl:px-12">
        <div className="col-span-5 flex min-w-0 flex-col gap-3 xl:col-span-6">
          <h2 id="custom-route-title" className="font-headline text-headline-lg uppercase text-on-lake">
            {t('customRoute.title')}
          </h2>
          <p className="max-w-prose font-body text-body-lg text-sky-light">{t('customRoute.text')}</p>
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
  const placeholder = <div ref={ref} className="col-span-7 h-[184px] rounded-pill border border-white/20 bg-white/10 xl:col-span-6" />;
  if (!near) return placeholder;
  return (
    <Suspense fallback={placeholder}>
      <CustomRouteForm className="col-span-7 min-w-0 xl:col-span-6" />
    </Suspense>
  );
}

/** Главная Э-1.1 — строго по эталону design-stitch/Home-Desktop.html (ТЗ 11.0), данные из API. */
export function HomePage() {
  return (
    <>
      <Hero />
      <WeekendBand />
      <StaysBand />
      <StepsBand />
      <CustomRouteBand />
    </>
  );
}

