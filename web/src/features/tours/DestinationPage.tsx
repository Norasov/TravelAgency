import { Elevation } from '@/components/Elevation';
import {listingImage} from '@/lib/listingImage';
import { useEffect } from 'react';
import { ChevronRight, Hotel, MapPinned, Star } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { ErrorState } from '@/components/ErrorState';
import { ButtonLink } from '@/components/ui/Button';
import { TourCard } from '@/components/cards/TourCard';
import { ApiError } from '@/api/client';
import { useDestination } from '@/api/tours';
import { formatShortDay, parseDateOnly } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';
import { cn } from '@/lib/cn';
import { altitudeOf } from '@/features/home/altitudes';

const container = 'mx-auto w-full max-w-7xl px-6 xl:px-12';

/** Направление Э-1.5: первый экран с фото и описанием, полоса туров (lake) и полоса отелей (teal-deep). */
export function DestinationPage() {
  const { id = '' } = useParams();
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const destination = useDestination(id);

  useEffect(() => {
    if (destination.data?.name) document.title = `${destination.data.name} — TravelAgency`;
  }, [destination.data?.name]);

  if (destination.isPending) {
    return (
      <div className="bg-lapis py-section" aria-busy>
        <div className={cn(container, 'flex flex-col gap-4')}>
          <div className="h-12 w-1/2 rounded-sm bg-white/10" />
          <div className="h-5 w-2/3 rounded-sm bg-white/10" />
        </div>
      </div>
    );
  }
  if (destination.isError) {
    const missing = destination.error instanceof ApiError && (destination.error.status === 404 || destination.error.status === 400);
    return (
      <section className="bg-lapis py-section">
        <div className={cn(container, 'flex flex-col items-start gap-4')}>
          {missing ? (
            <>
              <h1 className="font-headline text-headline-lg uppercase">{t('destinationPage.notFound')}</h1>
              <ButtonLink to="/tours">{t('tourPage.toCatalog')}</ButtonLink>
            </>
          ) : (
            <ErrorState error={destination.error} onRetry={() => void destination.refetch()} />
          )}
        </div>
      </section>
    );
  }

  const d = destination.data;
  const altitude = d.altitudeMeters ?? altitudeOf(d.name);
  const tours = d.tours ?? [];
  const cover = listingImage(d.imageUrl, d.name ?? '', 'tours');
  const fallback = listingImage(tours[0]?.imageUrl, d.name ?? '', 'tours');
  const hotels = (d.hotels ?? []).filter((h) => h.isActive !== false);

  return (
    <>
      <section className="region-cover relative overflow-hidden bg-lapis text-on-lapis">
        {fallback && fallback !== cover && <img src={fallback} alt="" className="absolute inset-0 h-full w-full object-cover" />}
        {cover ? <img src={cover} alt="" className="absolute inset-0 h-full w-full object-cover opacity-40" onError={(e) => (e.currentTarget.style.display = 'none')} /> : null}
        <div className="absolute inset-0 bg-gradient-to-r from-lapis via-lapis/85 to-lapis/35" />
        <div className={cn(container, 'relative flex flex-col gap-5 py-14')}>
          <nav aria-label={t('tourPage.breadcrumbs')}>
            <ol className="flex flex-wrap items-center gap-1.5 font-body text-body-sm text-sky-light">
              <li>
                <Link to="/" className="hover:text-sky-accent">
                  TravelAgency
                </Link>
              </li>
              <ChevronRight className="size-4" aria-hidden />
              <li>
                <Link to={`/tours?country=${d.countryId}`} className="hover:text-sky-accent">
                  {d.countryName}
                </Link>
              </li>
            </ol>
          </nav>
          <h1 className="break-words font-headline text-display-lg uppercase">{d.name}</h1>
          <p className="flex flex-wrap gap-x-4 font-body text-body-lg text-ice-blue">
            <span>{t('destinationPage.country', { name: d.countryName })}</span>
            {altitude != null && <Elevation meters={altitude} />}
          </p>
        </div>
      </section>

      <section className={cn(container, 'region-guide')} aria-labelledby="region-heading">
        <div>
          <h2 id="region-heading">{t('destinationPage.about')}</h2>
          <p className="whitespace-pre-line">{d.description || t('destinationPage.country', { name: d.countryName })}</p>
        </div>
        <div className="region-links">
          <a href="#dest-tours"><MapPinned aria-hidden />{t('destinationPage.tours')} · {tours.length}<ChevronRight aria-hidden /></a>
          {hotels.length > 0 && (
            <a href="#dest-hotels"><Hotel aria-hidden />{t('destinationPage.places')} · {hotels.length}<ChevronRight aria-hidden /></a>
          )}
        </div>
      </section>

      <section className="bg-lake py-section text-on-lake" aria-labelledby="dest-tours">
        <div className={cn(container, 'flex flex-col gap-8')}>
          <div className="flex flex-wrap items-end justify-between gap-6">
            <h2 id="dest-tours" className="font-headline text-headline-lg uppercase">
              {t('destinationPage.tours')}
            </h2>
            <ButtonLink to={`/tours?destination=${d.id}`} size="lg">
              {t('destinationPage.allInCatalog')}
            </ButtonLink>
          </div>
          {tours.length === 0 ? (
            <p className="rounded-lg border border-white/20 bg-white/10 p-6 font-body text-body-md">{t('destinationPage.toursEmpty')}</p>
          ) : (
            <ul className="grid grid-cols-3 items-stretch gap-4 xl:gap-6">
              {tours.map((tour) => (
                <li key={tour.id} className="min-w-0">
                  <TourCard
                    id={tour.id!}
                    title={tour.title ?? ''}
                    meta={[
                      tour.nights ? t('catalog.nights', { count: tour.nights }) : t('tour.days', { count: 1 }),
                      tour.nearestDeparture ? t('catalog.from', { date: formatShortDay(parseDateOnly(tour.nearestDeparture), language) }) : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    imageUrl={tour.imageUrl}
                    altitude={tour.isDomestic ? altitude : undefined}
                    priceFrom={tour.priceFrom}
                    approxPrices={tour.approxPrices}
                    badge={tour.tourType === 'Weekend' ? t('catalog.weekendBadge') : undefined}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {hotels.length ? (
        <section className="bg-teal-deep py-section text-on-teal-deep" aria-labelledby="dest-hotels">
          <div className={cn(container, 'flex flex-col gap-8')}>
            <h2 id="dest-hotels" className="font-headline text-headline-lg uppercase">
              {t('destinationPage.hotels')}
            </h2>
            <ul className="grid grid-cols-3 gap-4 xl:gap-6">
              {hotels.map((h) => (
                <li key={h.id} className="flex min-w-0 items-center justify-between gap-3 rounded-lg border border-white/20 bg-white/10 p-5">
                  <span className="flex min-w-0 items-center gap-3">
                    <Hotel className="size-6 shrink-0 text-ice-blue" strokeWidth={1.75} aria-hidden />
                    <span className="break-words font-title text-title-md">{h.name}</span>
                  </span>
                  {h.stars ? (
                    <span className="flex shrink-0 gap-0.5" aria-label={t('catalog.stars', { count: h.stars })}>
                      {Array.from({ length: h.stars }, (_, i) => (
                        <Star key={i} className="size-4 fill-ice-blue text-ice-blue" aria-hidden />
                      ))}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}
    </>
  );
}
