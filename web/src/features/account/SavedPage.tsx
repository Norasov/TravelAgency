import { useTranslation } from 'react-i18next';
import { useStayDetails, useTourDetails } from '@/api/catalog';
import { useSaved } from '@/lib/saved';
import { TourCard } from '@/components/cards/TourCard';
import { StayCard } from '@/components/cards/StayCard';
import { Favorite } from '@/components/Favorite';
import { ButtonLink } from '@/components/ui/Button';

export function SavedPage() {
  const { t } = useTranslation();
  const { tours, stays } = useSaved();
  const trips = useTourDetails(tours);
  const homes = useStayDetails(stays);
  return (
    <section className="lake-switch mx-auto grid max-w-7xl gap-6 px-8 py-12">
      <h1 className="font-headline text-headline-lg">{t('lake.saved')}</h1>
      <p>{tours.length + stays.length ? t('lake.local') : t('lake.empty')}</p>
      <div className="grid grid-cols-3 gap-5">
        {trips.map(({ data, isPending }, i) =>
          data ? (
            <TourCard
              key={tours[i]}
              id={tours[i]!}
              title={data.title ?? ''}
              meta={data.destinationName ?? ''}
              imageUrl={data.imageUrl}
              priceFrom={data.priceFrom}
              approxPrices={data.approxPrices}
            />
          ) : (
            <Missing key={tours[i]} id={tours[i]!} type="tours" loading={isPending} />
          ),
        )}
        {homes.map(({ data, isPending }, i) =>
          data ? (
            <StayCard
              key={stays[i]}
              id={stays[i]!}
              name={data.name ?? ''}
              meta={data.destinationName ?? ''}
              imageUrl={data.imageUrl}
              pricePerNight={data.priceFrom}
              approxPrices={data.approxPrices}
              note=""
            />
          ) : (
            <Missing key={stays[i]} id={stays[i]!} type="stays" loading={isPending} />
          ),
        )}
      </div>
      <div className="flex gap-3">
        <ButtonLink to="/tours">{t('nav.tours')}</ButtonLink>
        <ButtonLink to="/stays">{t('nav.stays')}</ButtonLink>
      </div>
    </section>
  );
}
function Missing({ id, type, loading }: { id: string; type: 'tours' | 'stays'; loading: boolean }) {
  const { t } = useTranslation();
  const title = t('lake.missing');
  return loading ? (
    <div className="skeleton h-72" aria-busy />
  ) : (
    <div className="flex items-center gap-3">
      {title}
      <Favorite id={id} type={type} title={title} />
    </div>
  );
}
