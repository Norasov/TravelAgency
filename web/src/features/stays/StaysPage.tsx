import { Discovery } from '@/components/Discovery';
import { useEffect, useRef } from 'react';
import { MapPin, SearchX, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { StayCard } from '@/components/cards/StayCard';
import { CardSkeleton } from '@/components/cards/CardSkeleton';
import { DatesField } from '@/components/DatesField';
import { ErrorState } from '@/components/ErrorState';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Pagination } from '@/components/ui/Pagination';
import { Select } from '@/components/ui/Select';
import { useHomeDestinations } from '@/api/tours';
import { nightsBetween, useStaysCatalog } from '@/api/stays';
import { PriceField } from '@/features/tours/TourFilters';
import { altitudeOf } from '@/features/home/altitudes';
import { formatNumber } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';
import { cn } from '@/lib/cn';
import { stayTripParams, useStayQuery } from './useStayQuery';
import type { StayQuery } from '@/api/stays';

export function StaysPage() {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const { query, update, reset } = useStayQuery();
  const stays = useStaysCatalog(query);
  const places = useHomeDestinations() ?? [];
  const resultsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    document.title = `${t('stayCatalog.title')} — TravelAgency`;
  }, [t]);

  const datesSet = Boolean(query.checkIn && query.checkOut);
  const nights = datesSet ? nightsBetween(query.checkIn!, query.checkOut!) : 0;
  const trip = stayTripParams(query);
  const total = stays.data?.totalRecords ?? 0;

  const goToPage = (page: number) => {
    update({ page: page > 1 ? page : undefined });
    resultsRef.current?.scrollIntoView({ block: 'start' });
  };

  return (
    <>
      <section className="discovery-head text-on-lapis" aria-labelledby="stays-catalog-title">
        <div className="mx-auto flex w-full max-w-7xl items-end justify-between gap-6 px-6 xl:px-12">
          <div className="flex min-w-0 flex-col gap-3">
            <h1 id="stays-catalog-title" className="font-headline text-headline-lg uppercase">
              {t('stayCatalog.title')}
            </h1>
            <p className="max-w-3xl font-body text-body-lg text-ice-blue">{t('stayCatalog.subtitle')}</p>
          </div>
          <Discovery
            choices={places}
            selected={query.destinationId}
            onSelect={(destinationId) => update({ destinationId })}
            sort={query.sortBy === 'price' || !query.sortBy ? (query.sortDesc ? 'price-desc' : 'price') : query.sortBy}
            sorts={[
              { value: 'price', key: 'stayCatalog.sortPrice' },
              { value: 'price-desc', key: 'stayCatalog.sortPriceDesc' },
              { value: 'date', key: 'stayCatalog.sortDate' },
              { value: 'popularity', key: 'stayCatalog.sortPopular' },
            ]}
            onSort={(v) =>
              update({
                sortBy: v === 'price-desc' ? 'price' : (v as StayQuery['sortBy']),
                sortDesc: v === 'price-desc' || undefined,
              })
            }
          >
            <form
              role="search"
              aria-label={t('catalog.filters')}
              className="flex flex-col gap-3 rounded-pill border border-white/20 bg-white/10 p-4 xl:p-5"
              onSubmit={(e) => e.preventDefault()}
            >
              <h2 className="font-label text-label-md uppercase tracking-wider text-ice-blue">{t('catalog.filters')}</h2>
              <Select
                label={t('catalog.destination')}
                icon={<MapPin strokeWidth={1.75} />}
                value={query.destinationId ?? ''}
                onChange={(e) => update({ destinationId: e.target.value || undefined })}
              >
                <option value="">{t('catalog.anyDestination')}</option>
                {places.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </Select>
              <DatesField
                label={t('stayCatalog.dates')}
                placeholder={t('stayCatalog.anyDates')}
                from={query.checkIn}
                to={query.checkOut}
                onChange={(checkIn, checkOut) => update({ checkIn, checkOut })}
              />
              <Select
                label={t('stayCatalog.guests')}
                icon={<Users strokeWidth={1.75} />}
                value={query.guests ?? ''}
                onChange={(e) => update({ guests: e.target.value ? Number(e.target.value) : undefined })}
              >
                <option value="">{t('catalog.any')}</option>
                {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    {t('stayCatalog.guestsCount', { count: n })}
                  </option>
                ))}
              </Select>
              <div className="grid grid-cols-1 gap-3 xl:grid-cols-2 xl:gap-2">
                <PriceField
                  label={t('stayCatalog.priceFrom')}
                  value={query.priceFrom}
                  onCommit={(v) => update({ priceFrom: v })}
                />
                <PriceField label={t('stayCatalog.priceTo')} value={query.priceTo} onCommit={(v) => update({ priceTo: v })} />
              </div>
              <div className="flex flex-col gap-1">
                <Checkbox
                  label={t('stays.breakfast')}
                  checked={query.breakfast === true}
                  onChange={(e) => update({ breakfast: e.target.checked || undefined })}
                />
                <Checkbox
                  label={t('stayCatalog.available')}
                  hint={datesSet ? undefined : t('stayCatalog.availableHint')}
                  disabled={!datesSet}
                  checked={datesSet && query.onlyAvailable === true}
                  onChange={(e) => update({ onlyAvailable: e.target.checked || undefined })}
                />
              </div>
              <Button variant="secondary" onClick={reset}>
                {t('catalog.reset')}
              </Button>
            </form>
          </Discovery>
        </div>
      </section>

      <section className="discovery-results text-on-teal-deep">
        <div ref={resultsRef} className="mx-auto flex w-full max-w-7xl scroll-mt-24 items-start gap-6 px-6 xl:gap-8 xl:px-12">
          <div className="flex min-w-0 flex-1 flex-col gap-5">
            <p className="min-h-[28px] font-title text-title-md" role="status" aria-live="polite">
              {stays.data ? t('stayCatalog.found', { count: total }) : null}
              {stays.data && datesSet ? (
                <span className="font-body text-body-md text-sky-light"> · {t('stayCatalog.forNights', { count: nights })}</span>
              ) : null}
            </p>

            {stays.isError && !stays.data ? (
              <ErrorState error={stays.error} onRetry={() => void stays.refetch()} />
            ) : stays.isPending ? (
              <div className="grid grid-cols-3 gap-4 xl:gap-6" aria-busy>
                {Array.from({ length: 6 }, (_, i) => (
                  <CardSkeleton key={i} photoClass="h-44" />
                ))}
              </div>
            ) : total === 0 ? (
              <div className="flex flex-col items-start gap-4 rounded-pill border border-white/20 bg-white/10 p-8">
                <SearchX className="size-8 text-ice-blue" strokeWidth={1.75} aria-hidden />
                <h2 className="font-headline text-headline-sm uppercase">{t('stayCatalog.empty')}</h2>
                <p className="max-w-prose font-body text-body-md text-sky-light">{t('catalog.emptyHint')}</p>
                <Button onClick={reset}>{t('catalog.reset')}</Button>
              </div>
            ) : (
              <ul
                className={cn(
                  'grid grid-cols-3 items-stretch gap-4 transition-opacity xl:gap-6',
                  stays.isFetching && 'opacity-60',
                )}
                aria-busy={stays.isFetching}
              >
                {stays.data.data?.map((stay) => {
                  const altitude = stay.altitudeMeters ?? altitudeOf(stay.destinationName);
                  const meta = [
                    stay.destinationName,
                    altitude ? t('profile.meters', { value: formatNumber(altitude, language) }) : null,
                  ]
                    .filter(Boolean)
                    .join(' · ');
                  const breakfast = stay.breakfastIncluded ? t('stays.breakfast') : t('stays.noBreakfast');
                  return (
                    <li key={stay.id} className="min-w-0">
                      <StayCard
                        id={stay.id!}
                        href={`/stays/${stay.id}${trip ? `?${trip}` : ''}`}
                        name={stay.name ?? ''}
                        meta={meta}
                        imageUrl={stay.imageUrl}
                        pricePerNight={stay.priceFrom}
                        approxPrices={stay.approxPrices}
                        note={
                          stay.freeRooms != null
                            ? `${breakfast} · ${t('stayCatalog.freeRooms', { count: stay.freeRooms })}`
                            : breakfast
                        }
                      />
                    </li>
                  );
                })}
              </ul>
            )}

            {stays.data ? <Pagination page={stays.data.pageNumber} total={stays.data.totalPages} onChange={goToPage} /> : null}
          </div>
        </div>
      </section>
    </>
  );
}
