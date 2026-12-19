import { useTranslation } from 'react-i18next';
import { ButtonLink } from '@/components/ui/Button';
import { StayCard } from '@/components/cards/StayCard';
import { CardSkeleton } from '@/components/cards/CardSkeleton';
import { ErrorState } from '@/components/ErrorState';
import { useFeaturedStays, useStayDetails } from '@/api/catalog';
import { formatNumber } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';
import { altitudeOf } from './altitudes';

/** Полоса «Ночёвка у памирской семьи» (teal-deep): от 1280 px текст слева и три дома справа, уже — текст сверху. */
export function StaysBand() {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const stays = useFeaturedStays(3);
  const details = useStayDetails(stays.data?.map((x) => x.id!) ?? []);

  return (
    <section id="guesthouses" className="bg-teal-deep py-section text-on-teal-deep" aria-labelledby="stays-title">
      <div className="mx-auto grid w-full max-w-7xl grid-cols-12 items-start gap-6 px-6 xl:gap-8 xl:px-12">
        <div className="col-span-12 flex items-end justify-between gap-6 xl:col-span-4 xl:flex-col xl:items-start xl:justify-start xl:gap-4 xl:pt-2">
          <div className="flex min-w-0 flex-col gap-2 xl:gap-4">
            <h2 id="stays-title" className="font-headline text-headline-lg uppercase text-on-teal-deep">
              {t('stays.title')}
            </h2>
            <p className="max-w-2xl font-body text-body-md text-sky-light">{t('stays.subtitle')}</p>
          </div>
          <ButtonLink to="/stays" size="lg" className="shrink-0 xl:mt-2">
            {t('stays.choose')}
          </ButtonLink>
        </div>

        <div className="col-span-12 min-w-0 xl:col-span-8">
          {stays.isError ? (
            <ErrorState error={stays.error} onRetry={() => void stays.refetch()} />
          ) : stays.isPending ? (
            <div className="grid grid-cols-3 gap-4 xl:gap-5">
              {[0, 1, 2].map((i) => (
                <CardSkeleton key={i} photoClass="h-44" />
              ))}
            </div>
          ) : stays.data.length === 0 ? (
            <p className="rounded-lg border border-white/20 bg-white/10 p-6 font-body text-body-md">{t('stays.empty')}</p>
          ) : (
            <ul className="grid grid-cols-3 items-stretch gap-4 xl:gap-5">
              {stays.data.map((stay, i) => {
                const altitude = stay.altitudeMeters ?? altitudeOf(stay.destinationName);
                const meta = [altitude ? t('profile.meters', { value: formatNumber(altitude, language) }) : null, stay.destinationName]
                  .filter(Boolean)
                  .join(' · ');
                return (
                  <li key={stay.id} className="min-w-0">
                    <StayCard
                      id={stay.id!}
                      name={stay.name ?? ''}
                      meta={meta}
                      imageUrl={stay.imageUrl}
                      hostName={details[i]?.data?.partnerName}
                      pricePerNight={stay.priceFrom}
                      approxPrices={stay.approxPrices}
                      note={stay.breakfastIncluded ? t('stays.breakfast') : t('stays.noBreakfast')}
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
