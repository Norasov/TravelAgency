import { UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Photo } from '@/components/Photo';
import { ApproxPriceTag, useMoney } from '@/components/Money';
import type { ApproxPrice } from '@/api/catalog';
import { formatNumber } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';

export interface TourCardProps {
  id: string;
  title: string;
  meta: string;
  imageUrl?: string | null;
  altitude?: number;
  priceFrom?: number | null;
  approxPrices?: ApproxPrice[] | null;
  seatsLeft?: number;
  guideName?: string | null;
}

/** Светлая карточка тура на цветной полосе (11.3): радиус 16, фото 224 px, бейдж высоты, цена Unbounded цвета lake. */
export function TourCard({ id, title, meta, imageUrl, altitude, priceFrom, approxPrices, seatsLeft, guideName }: TourCardProps) {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const money = useMoney();
  return (
    <article className="group relative flex h-full flex-col justify-between overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface shadow-md transition-shadow duration-state-change ease-state-change hover:shadow-lg">
      <div>
        <div className="relative h-56">
          <Photo src={imageUrl} alt={title} className="h-full w-full" />
          {altitude ? (
            <span className="absolute left-3 top-3 inline-flex items-center rounded-full bg-ice-blue px-3 py-1 text-on-ice-blue">
              <span className="font-headline text-label-sm tabular-nums">
                <span className="sr-only">{t('tour.altitude', { value: formatNumber(altitude, language) })}</span>
                <span aria-hidden>{t('profile.meters', { value: formatNumber(altitude, language) })}</span>
              </span>
            </span>
          ) : null}
        </div>
        <header className="p-5 pb-2">
          <h3 className="break-words font-title text-title-lg text-light-on-surface">
            {/* Вся карточка — одна ссылка, текст ссылки — название тура. */}
            <Link to={`/tours/${id}`} className="after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none group-has-[:focus-visible]:underline">
              {title}
            </Link>
          </h3>
        </header>
        <div className="px-5 py-1">
          <p className="break-words font-body text-body-md text-light-on-surface-variant">{meta}</p>
          {guideName ? (
            <p className="mt-1 flex min-w-0 items-center gap-1.5 break-words font-body text-body-sm text-light-on-surface-variant">
              <UserRound className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
              <span className="sr-only">{t('tour.guideLabel')}: </span>
              {guideName}
            </p>
          ) : null}
        </div>
      </div>
      <footer className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-light-outline-variant p-5 pt-4">
        <span className="flex flex-col">
          {priceFrom != null ? (
            <span className="font-headline text-title-md text-lake tabular-nums">{t('money.from', { price: money.long(priceFrom) })}</span>
          ) : null}
          <ApproxPriceTag prices={approxPrices} className="font-body text-body-sm text-light-on-surface-variant" />
        </span>
        {seatsLeft != null ? (
          <span className="whitespace-nowrap rounded-full bg-sky-light px-3 py-1 font-label text-label-md text-on-sky-light">
            {seatsLeft > 0 ? t('tour.seatsLeft', { count: seatsLeft }) : t('tour.noSeats')}
          </span>
        ) : null}
      </footer>
    </article>
  );
}
