import { Navigate } from 'react-router';
import { useMe } from '@/api/auth';
import { useToken } from '@/lib/token';
import { ErrorState } from '@/components/ErrorState';
import { useState } from 'react';
import { Heart } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useStayDetails, useTourDetails } from '@/api/catalog';
import { useSaved } from '@/lib/saved';
import { TourCard } from '@/components/cards/TourCard';
import { StayCard } from '@/components/cards/StayCard';
import { Favorite } from '@/components/Favorite';
import { ButtonLink } from '@/components/ui/Button';

export function SavedPage({ preview = false }: { preview?: boolean }) {
  const signedIn = useToken((s) => Boolean(s.token));
  const me = useMe();
  if (!signedIn) return <Navigate to="/login?returnTo=%2Ffavorites" replace />;
  if (me.isError) return <ErrorState error={me.error} onRetry={() => void me.refetch()} />;
  if (!me.data?.id) return <div aria-busy="true" className="h-44" />;
  return <SavedList key={me.data.id} preview={preview} />;
}

function SavedList({ preview }: { preview: boolean }) {
  const { t } = useTranslation();
  const saved = useSaved();
  const tours = preview ? saved.tours.slice(0, 3) : saved.tours;
  const stays = preview ? saved.stays.slice(0, 3 - tours.length) : saved.stays;
  const [kind, setKind] = useState<'all' | 'tours' | 'stays'>('all');
  const trips = useTourDetails(kind === 'stays' ? [] : tours);
  const homes = useStayDetails(kind === 'tours' ? [] : stays);
  return (
    <section
      className={
        'saved-list ' +
        (tours.length + stays.length ? '' : 'empty-saved ') +
        'lake-switch mx-auto grid max-w-7xl gap-6 px-8 py-12'
      }
    >
      <Heart size={40} aria-hidden />
      {preview ? (
        <h2 className="font-headline text-headline-sm">{t('lake.saved')}</h2>
      ) : (
        <h1 className="font-headline text-headline-lg">{t('lake.saved')}</h1>
      )}
      <p>{tours.length + stays.length ? t('lake.local') : t('lake.empty')}</p>
      {!preview && tours.length + stays.length > 0 && (
        <div className="saved-tabs">
          {(['all', 'tours', 'stays'] as const).map((k) => (
            <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>
              {k === 'all' ? t('lake.saved') : t('nav.' + k)} ·{' '}
              {k === 'all' ? tours.length + stays.length : k === 'tours' ? tours.length : stays.length}
            </button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-3 gap-5">
        {kind !== 'all' && !saved[kind].length && <p className="col-span-3">{t('lake.empty')}</p>}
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
        {preview && (
          <ButtonLink to="/favorites">
            {t('lake.saved')} · {saved.tours.length + saved.stays.length}
          </ButtonLink>
        )}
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
