import { Favorite } from '@/components/Favorite';
import { listingImage } from '@/lib/listingImage';
import { UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Photo } from '@/components/Photo';
import { ApproxPriceTag, useMoney } from '@/components/Money';
import type { ApproxPrice } from '@/api/catalog';
import { formatNumber } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';
import { cn } from '@/lib/cn';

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
  /** Метка над фото справа, например «Выходные». */
  badge?: string;
  /** Адрес карточки тура, если к нему нужно добавить параметры (число туристов из поиска). */
  href?: string;
  /** Каталог: фото ниже и меньше отступы, чтобы три карточки помещались рядом с фильтрами. */
  compact?: boolean;
}

export function TourCard({ id, title, meta, imageUrl, altitude, priceFrom, approxPrices, seatsLeft, guideName, badge, href, compact }: TourCardProps) {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const money = useMoney();
  return (
    <article className="lake-tile group relative flex h-full flex-col justify-between overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface shadow-md transition-shadow duration-state-change ease-state-change hover:shadow-lg">
      <Favorite type="tours" id={id} title={title} />
      <div>
        <div className={cn('tile-art', compact ? 'h-44' : 'h-56')}>
          <Photo src={listingImage(imageUrl,title,'tours')} alt={title} className="h-full w-full" />
          {altitude ? (
            <span className="absolute left-3 top-3 inline-flex items-center rounded-full bg-ice-blue px-3 py-1 text-on-ice-blue">
              <span className="font-headline text-label-sm tabular-nums">
                <span className="sr-only">{t('tour.altitude', { value: formatNumber(altitude, language) })}</span>
                <span aria-hidden>{t('profile.meters', { value: formatNumber(altitude, language) })}</span>
              </span>
            </span>
          ) : null}
          {badge ? (
            <span className="absolute right-3 top-3 rounded-full bg-lapis px-3 py-1 font-label text-label-sm text-on-lapis">{badge}</span>
          ) : null}
        </div>
        <header className={compact ? 'p-4 pb-1.5' : 'p-5 pb-2'}>
          <h3 className={cn('break-words font-title text-light-on-surface', compact ? 'text-title-md' : 'text-title-lg')}>
            {/* Вся карточка — одна ссылка, текст ссылки — название тура. */}
            <Link to={href ?? `/tours/${id}`} className="after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none group-has-[:focus-visible]:underline">
              {title}
            </Link>
          </h3>
        </header>
        <div className={compact ? 'px-4 py-0.5' : 'px-5 py-1'}>
          <p className={cn('break-words font-body text-light-on-surface-variant', compact ? 'text-body-sm' : 'text-body-md')}>{meta}</p>
          {guideName ? (
            <p className="mt-1 flex min-w-0 items-center gap-1.5 break-words font-body text-body-sm text-light-on-surface-variant">
              <UserRound className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
              <span className="sr-only">{t('tour.guideLabel')}: </span>
              {guideName}
            </p>
          ) : null}
        </div>
      </div>
      <footer className={cn('mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-light-outline-variant', compact ? 'p-4 pt-3' : 'p-5 pt-4')}>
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
