import { Elevation } from '@/components/Elevation';
import { Favorite } from '@/components/Favorite';
import { listingImage } from '@/lib/listingImage';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Photo } from '@/components/Photo';
import { ApproxPriceTag, useMoney } from '@/components/Money';
import type { ApproxPrice } from '@/api/catalog';

export interface StayCardProps {
  id: string;
  name: string;
  meta: string;
  altitude?: number;
  imageUrl?: string | null;
  hostName?: string | null;
  hostAvatarUrl?: string | null;
  pricePerNight?: number | null;
  approxPrices?: ApproxPrice[] | null;
  note: string;
  /** Ссылка с датами и гостями из каталога; по умолчанию — просто карточка дома. */
  href?: string;
}

const AVATAR_COLORS = ['bg-lake text-on-lake', 'bg-lapis text-on-lapis', 'bg-glacier-slate text-on-glacier-slate'];

export function StayCard({ id, name, meta, altitude, imageUrl, hostName, hostAvatarUrl, pricePerNight, approxPrices, note, href }: StayCardProps) {
  const { t } = useTranslation();
  const money = useMoney();
  const initial = hostName?.trim().charAt(0).toUpperCase();
  const colour = AVATAR_COLORS[(hostName?.length ?? 0) % AVATAR_COLORS.length];
  return (
    <article className="lake-tile group relative flex h-full flex-col justify-between overflow-hidden rounded-lg border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface transition-shadow duration-state-change ease-state-change hover:shadow-md">
      <Favorite type="stays" id={id} title={name} />
      <div>
        <div className="tile-art"><Photo src={listingImage(imageUrl,name,'stays')} alt={name} className="h-full w-full" /></div>
        <header className="p-4 pb-2">
          <h3 className="break-words font-title text-title-md text-light-on-surface">
            <Link aria-label={name} to={href ?? `/stays/${id}`} className="after:absolute after:inset-0 after:rounded-lg focus-visible:outline-none group-has-[:focus-visible]:underline">
              {name}
              {altitude != null && <Elevation meters={altitude} badge />}
            </Link>
          </h3>
          <p className="break-words font-body text-body-sm text-light-on-surface-variant">{meta}</p>
        </header>
        {hostName ? (
          <div className="flex items-center gap-2.5 px-4 py-2">
            {hostAvatarUrl ? (
              <img src={hostAvatarUrl} alt="" className="size-9 shrink-0 rounded-full object-cover" loading="lazy" />
            ) : (
              <span className={`flex size-9 shrink-0 items-center justify-center rounded-full font-headline text-label-md ${colour}`} aria-hidden>
                {initial}
              </span>
            )}
            <span className="min-w-0 break-words font-body text-body-sm font-medium text-light-on-surface">{t('stays.host', { name: hostName })}</span>
          </div>
        ) : null}
      </div>
      <footer className="mt-2 flex flex-col gap-1 border-t border-light-outline-variant p-4 pt-3">
        {pricePerNight != null ? (
          <span className="font-headline text-title-md text-lake tabular-nums">{t('money.perNight', { price: money.long(pricePerNight) })}</span>
        ) : null}
        <ApproxPriceTag prices={approxPrices} className="font-body text-body-sm text-light-on-surface-variant" />
        <span className="font-label text-label-sm text-light-primary">{note}</span>
      </footer>
    </article>
  );
}
