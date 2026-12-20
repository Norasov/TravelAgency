import { Discovery } from '@/components/Discovery';
import { useEffect, useRef } from 'react';
import { SearchX } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { TourCard } from '@/components/cards/TourCard';
import { CardSkeleton } from '@/components/cards/CardSkeleton';
import { ErrorState } from '@/components/ErrorState';

import { Button } from '@/components/ui/Button';
import { Pagination } from '@/components/ui/Pagination';
import { useDestinations, useToursCatalog, type TourQuery } from '@/api/tours';
import type { TourListItem } from '@/api/catalog';
import { formatShortDay, parseDateOnly } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';
import { cn } from '@/lib/cn';
import { altitudeOf } from '@/features/home/altitudes';
import { TourFilters } from './TourFilters';
import { useTourQuery } from './useTourQuery';

const SORTS = [
  { value: 'price', key: 'catalog.sortPriceAsc' },
  { value: 'price-desc', key: 'catalog.sortPriceDesc' },
  { value: 'date', key: 'catalog.sortDate' },
  { value: 'popularity', key: 'catalog.sortPopular' },
  { value: 'nights', key: 'catalog.sortNights' },
] as const;

/** «Анталья, Турция · 7 ночей · с 16 янв» — место, длительность и ближайший выезд. */
function useCatalogMeta() {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  return (tour: TourListItem) =>
    [
      tour.isDomestic ? tour.destinationName : `${tour.destinationName}, ${tour.countryName}`,
      tour.nights ? t('catalog.nights', { count: tour.nights }) : t('tour.days', { count: 1 }),
      tour.nearestDeparture ? t('catalog.from', { date: formatShortDay(parseDateOnly(tour.nearestDeparture), language) }) : null,
    ]
      .filter(Boolean)
      .join(' · ');
}

export function CatalogPage({ weekend = false }: { weekend?: boolean }) {
  const { t } = useTranslation();
  const { query, extra, update, reset } = useTourQuery();
  const destinations = useDestinations();
  const meta = useCatalogMeta();
  const resultsRef = useRef<HTMLDivElement>(null);

  // Туры выходного дня — всегда по Таджикистану, по умолчанию сначала ближайшие выезды.
  const effective: TourQuery = weekend ? { ...query, domestic: true, sortBy: query.sortBy ?? 'date' } : query;
  const tours = useToursCatalog(effective);

  // «Куда» из строки поиска на главной: находим направление или страну по названию.
  const q = extra.q.trim().toLowerCase();
  const match = q
    ? (destinations.data?.find((d) => (d.name ?? '').toLowerCase().includes(q)) ??
      destinations.data?.find((d) => (d.countryName ?? '').toLowerCase().includes(q)))
    : undefined;
  useEffect(() => {
    if (!q || !destinations.data) return;
    if (match && (match.name ?? '').toLowerCase().includes(q)) update({ destinationId: match.id, q: null });
    else if (match) update({ countryId: match.countryId, q: null });
  }, [q, match, destinations.data, update]);
  const searchMissed = Boolean(q && destinations.data && !match);

  const sortValue =
    effective.sortBy === 'price' || !effective.sortBy ? (effective.sortDesc ? 'price-desc' : 'price') : effective.sortBy;
  const people = new URLSearchParams();
  if (extra.adults) people.set('adults', String(extra.adults));
  if (extra.children) people.set('children', String(extra.children));
  const peopleQuery = people.toString();

  const resetAll = () => {
    const keep: Record<string, string> = {};
    if (extra.adults) keep.adults = String(extra.adults);
    if (extra.children) keep.children = String(extra.children);
    reset(keep);
  };

  const goToPage = (page: number) => {
    update({ page: page > 1 ? page : undefined }, { keepPage: true });
    resultsRef.current?.scrollIntoView({
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      block: 'start',
    });
  };

  const total = tours.data?.totalRecords ?? 0;

  return (
    <>
      <section className="discovery-head text-on-lapis" aria-labelledby="catalog-title">
        <div className="mx-auto flex w-full max-w-7xl flex-wrap items-end justify-between gap-6 px-6 xl:px-12">
          <div className="flex min-w-0 max-w-3xl flex-col gap-3">
            <h1 id="catalog-title" className="font-headline text-headline-lg uppercase">
              {weekend ? t('catalog.weekendTitle') : t('catalog.title')}
            </h1>
            <p className="font-body text-body-lg text-ice-blue">
              {weekend ? t('catalog.weekendSubtitle') : t('catalog.subtitle')}
            </p>
          </div>
          <Discovery
            choices={(destinations.data ?? []).filter(
              (d) => !weekend || ['Таджикистан', 'Тоҷикистон', 'Tajikistan'].includes(d.countryName ?? ''),
            )}
            selected={query.destinationId}
            onSelect={(destinationId) => update({ destinationId, countryId: undefined, q: null })}
            sort={sortValue}
            sorts={SORTS}
            onSort={(v) =>
              update({
                sortBy: v === 'price-desc' ? 'price' : (v as TourQuery['sortBy']),
                sortDesc: v === 'price-desc' || undefined,
              })
            }
          >
            <TourFilters query={effective} update={update} onReset={resetAll} domesticOnly={weekend} />
          </Discovery>
        </div>
      </section>

      <section className="discovery-results text-on-lake">
        <div ref={resultsRef} className="mx-auto flex w-full max-w-7xl scroll-mt-24 items-start gap-6 px-6 xl:gap-8 xl:px-12">
          <div className="flex min-w-0 flex-1 flex-col gap-5">
            <div className="flex min-h-[28px] flex-wrap items-center justify-between gap-3">
              <p className="font-title text-title-md" role="status" aria-live="polite">
                {tours.data ? t('catalog.found', { count: total }) : null}
              </p>
              {tours.data && tours.data.totalPages > 1 ? (
                <p className="font-body text-body-sm text-light-secondary-container">
                  {t('catalog.pageOf', { page: tours.data.pageNumber, total: tours.data.totalPages })}
                </p>
              ) : null}
            </div>

            {searchMissed ? (
              <p className="rounded-field border border-white/20 bg-white/10 px-4 py-3 font-body text-body-md">
                {t('catalog.searchNotFound', { q: extra.q })}
              </p>
            ) : null}

            {tours.isError && !tours.data ? (
              <ErrorState error={tours.error} onRetry={() => void tours.refetch()} />
            ) : tours.isPending ? (
              <div className="grid grid-cols-3 gap-4 xl:gap-6" aria-busy>
                {Array.from({ length: 6 }, (_, i) => (
                  <CardSkeleton key={i} photoClass="h-44" />
                ))}
              </div>
            ) : total === 0 ? (
              <div className="flex flex-col items-start gap-4 rounded-pill border border-white/20 bg-white/10 p-8">
                <SearchX className="size-8 text-ice-blue" strokeWidth={1.75} aria-hidden />
                <h2 className="font-headline text-headline-sm uppercase">{t('catalog.empty')}</h2>
                <p className="max-w-prose font-body text-body-md text-sky-light">{t('catalog.emptyHint')}</p>
                <Button onClick={resetAll}>{t('catalog.reset')}</Button>
              </div>
            ) : (
              <ul
                className={cn(
                  'grid grid-cols-3 items-stretch gap-4 transition-opacity xl:gap-6',
                  tours.isFetching && 'opacity-60',
                )}
                aria-busy={tours.isFetching}
              >
                {tours.data.data?.map((tour) => (
                  <li key={tour.id} className="min-w-0">
                    <TourCard
                      compact
                      id={tour.id!}
                      href={`/tours/${tour.id}${peopleQuery ? `?${peopleQuery}` : ''}`}
                      title={tour.title ?? ''}
                      meta={meta(tour)}
                      imageUrl={tour.imageUrl}
                      altitude={tour.isDomestic ? (tour.altitudeMeters ?? altitudeOf(tour.destinationName)) : undefined}
                      priceFrom={tour.priceFrom}
                      approxPrices={tour.approxPrices}
                      badge={tour.tourType === 'Weekend' ? t('catalog.weekendBadge') : undefined}
                    />
                  </li>
                ))}
              </ul>
            )}

            {tours.data ? <Pagination page={tours.data.pageNumber} total={tours.data.totalPages} onChange={goToPage} /> : null}
          </div>
        </div>
      </section>
    </>
  );
}
