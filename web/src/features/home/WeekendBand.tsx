import { useTranslation } from 'react-i18next';
import { ButtonLink } from '@/components/ui/Button';
import { TourCard } from '@/components/cards/TourCard';
import { CardSkeleton } from '@/components/cards/CardSkeleton';
import { ErrorState } from '@/components/ErrorState';
import { useTourDetails, useWeekendTours, type TourListItem, type TourDetails } from '@/api/catalog';
import { parseDateOnly, weekdayName } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';
import { altitudeOf } from './altitudes';

/** «Суббота · 1 день · Искандеркуль» — день выезда, длительность и место. */
function useTourMeta() {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  return (tour: TourListItem) =>
    [
      tour.nearestDeparture ? weekdayName(parseDateOnly(tour.nearestDeparture), language) : null,
      t('tour.days', { count: (tour.nights ?? 0) + 1 }),
      tour.destinationName,
    ]
      .filter(Boolean)
      .join(' · ');
}

/** Свободные места ближайшего открытого выезда. */
function seatsOf(details?: TourDetails) {
  const next = details?.nearestDepartures?.find((d) => d.status === 'Open') ?? details?.nearestDepartures?.[0];
  return next?.freeSeats;
}

/** Полоса «На выходные из Душанбе» (lake) с тремя светлыми карточками. */
export function WeekendBand() {
  const { t } = useTranslation();
  const tours = useWeekendTours(3);
  const details = useTourDetails(tours.data?.map((x) => x.id!) ?? []);
  const meta = useTourMeta();

  return (
    <section id="weekend" className="bg-lake py-section text-on-lake" aria-labelledby="weekend-title">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-6 xl:px-12">
        <div className="flex items-end justify-between gap-6">
          <div className="flex min-w-0 flex-col gap-2">
            <h2 id="weekend-title" className="font-headline text-headline-lg uppercase text-on-lake">
              {t('weekend.title')}
            </h2>
            <p className="font-body text-body-md text-light-secondary-container">{t('weekend.subtitle')}</p>
          </div>
          <ButtonLink to="/weekend" size="lg" className="shrink-0">
            {t('weekend.all')}
          </ButtonLink>
        </div>

        {tours.isError ? (
          <ErrorState error={tours.error} onRetry={() => void tours.refetch()} />
        ) : tours.isPending ? (
          <div className="grid grid-cols-3 gap-4 xl:gap-6">
            {[0, 1, 2].map((i) => (
              <CardSkeleton key={i} />
            ))}
          </div>
        ) : tours.data.length === 0 ? (
          <p className="rounded-lg border border-white/20 bg-white/10 p-6 font-body text-body-md">{t('weekend.empty')}</p>
        ) : (
          <ul className="grid grid-cols-3 items-stretch gap-4 xl:gap-6">
            {tours.data.map((tour, i) => (
              <li key={tour.id} className="min-w-0">
                <TourCard
                  id={tour.id!}
                  title={tour.title ?? ''}
                  meta={meta(tour)}
                  imageUrl={tour.imageUrl}
                  altitude={tour.altitudeMeters ?? altitudeOf(tour.destinationName)}
                  priceFrom={tour.priceFrom}
                  approxPrices={tour.approxPrices}
                  seatsLeft={seatsOf(details[i]?.data)}
                  guideName={details[i]?.data?.partnerName}
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
