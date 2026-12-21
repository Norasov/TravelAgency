import { listingGallery } from '@/lib/listingImage';
import { Favorite } from '@/components/Favorite';
import { useEffect } from 'react';
import { BedDouble, ChevronRight, Coffee, LogIn, MapPin, Phone, ShieldCheck, UserRound, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { ApiError } from '@/api/client';
import { nightsBetween, stayPrice, useStay, type StayRoom } from '@/api/stays';
import { ApproxPriceTag, useMoney } from '@/components/Money';
import { DatesField } from '@/components/DatesField';
import { ErrorState } from '@/components/ErrorState';
import { MapLink } from '@/components/MapLink';
import { buttonClass, ButtonLink } from '@/components/ui/Button';
import { Stepper } from '@/components/ui/Stepper';
import { Gallery, ShareButtons } from '@/features/tours/TourPage';
import { altitudeOf } from '@/features/home/altitudes';
import { daysBefore } from '@/lib/penalties';
import { formatNumber, toDateOnly } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';
import { useToken } from '@/lib/token';
import { cn } from '@/lib/cn';
import { stayTripParams, useStayQuery } from './useStayQuery';

const container = 'mx-auto w-full max-w-7xl px-6 xl:px-12';

/**
 * Карточка гостевого дома Э-1.7 (ФФ-1.5): фото и описание на lapis, ниже на teal-deep — даты и гости,
 * комнаты со свободным количеством на эти ночи, цена за ночь и итог за все ночи.
 */
export function StayPage() {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const money = useMoney();
  const { id = '' } = useParams();
  const { query, update } = useStayQuery();
  // Даты проверяем до запроса: с неверными сервер не отдаст и сам дом.
  const asked = query.checkIn && query.checkOut ? nightsBetween(query.checkIn, query.checkOut) : 0;
  const datesProblem = !query.checkIn || !query.checkOut ? null : query.checkIn < toDateOnly(new Date()) || asked <= 0 ? 'stayPage.badDates' : asked > 30 ? 'stayPage.maxNights' : null;
  const stay = useStay(id, datesProblem ? undefined : query.checkIn, datesProblem ? undefined : query.checkOut);
  const guests = query.guests ?? 2;

  useEffect(() => {
    if (stay.data?.name) document.title = `${stay.data.name} — TravelAgency`;
  }, [stay.data?.name]);

  if (stay.isPending) {
    return (
      <section className="bg-lapis py-10">
        <div className={cn(container, 'flex flex-col gap-6')} aria-busy>
          <div className="h-12 w-2/3 animate-pulse rounded-field bg-white/10" />
          <div className="h-[420px] animate-pulse rounded-pill bg-white/10" />
        </div>
      </section>
    );
  }
  if (stay.isError && !stay.data) {
    const missing = stay.error instanceof ApiError && stay.error.status === 404;
    return (
      <section className="bg-lapis py-section text-on-lapis">
        <div className={cn(container, 'flex flex-col items-start gap-4')}>
          {missing ? (
            <>
              <h1 className="font-headline text-headline-lg uppercase">{t('stayPage.notFound')}</h1>
              <ButtonLink to="/stays">{t('stayPage.toCatalog')}</ButtonLink>
            </>
          ) : (
            <ErrorState error={stay.error} onRetry={() => void stay.refetch()} />
          )}
        </div>
      </section>
    );
  }

  const data = stay.data!;
  const datesError = datesProblem ? t(datesProblem, { count: 30 }) : stay.isError && stay.error instanceof ApiError ? stay.error.message : null;
  const datesSet = Boolean(query.checkIn && query.checkOut) && !datesError;
  const nights = datesSet ? nightsBetween(query.checkIn!, query.checkOut!) : 0;
  const altitude = data.altitudeMeters ?? data.destinationAltitudeMeters ?? altitudeOf(data.destinationName);
  const facts = [
    { icon: <MapPin />, text: data.destinationName || '' },
    altitude ? { icon: <MapPin />, text: t('profile.meters', { value: formatNumber(altitude, language) }) } : null,
    { icon: <Coffee />, text: data.breakfastIncluded ? t('stays.breakfast') : t('stays.noBreakfast') },
    { icon: <UserRound />, text: <Link to={`/partners/${data.partnerId}`} className="hover:text-sky-accent hover:underline">{t('stays.host', { name: data.partnerName })}</Link> },
  ].filter(Boolean) as Array<{ icon: React.ReactNode; text: React.ReactNode }>;
  const rooms = (data.rooms ?? []).filter((r) => r.isActive !== false).sort((a, b) => (a.pricePerNight ?? 0) - (b.pricePerNight ?? 0));

  return (
    <>
      <section className="bg-lapis pb-10 pt-6 text-on-lapis">
        <div className={cn(container, 'flex flex-col gap-6')}>
          <nav aria-label={t('tourPage.breadcrumbs')}>
            <ol className="flex flex-wrap items-center gap-1.5 font-body text-body-sm text-sky-light">
              <li>
                <Link to="/" className="hover:text-sky-accent">
                  TravelAgency
                </Link>
              </li>
              <ChevronRight className="size-4" aria-hidden />
              <li>
                <Link to={`/stays${stayTripParams(query) ? `?${stayTripParams(query)}` : ''}`} className="hover:text-sky-accent">
                  {t('nav.stays')}
                </Link>
              </li>
              <ChevronRight className="size-4" aria-hidden />
              <li aria-current="page" className="min-w-0 truncate text-on-lapis">
                {data.name}
              </li>
            </ol>
          </nav>
          <div className="stay-cover">
            <Gallery photos={listingGallery(data.photos, data.imageUrl, data.name ?? '', 'stays')} title={data.name ?? ''} />
            <div className="stay-caption flex flex-wrap items-end justify-between gap-6">
              <div className="flex min-w-0 max-w-4xl flex-col gap-3">
                <h1 className="break-words font-headline text-headline-lg uppercase">{data.name}</h1>
                <ul className="flex flex-wrap gap-x-5 gap-y-2">
                  {facts.map((f, i) => (
                    <li key={i} className="flex items-center gap-2 font-body text-body-md text-sky-light [&_svg]:size-[18px] [&_svg]:shrink-0 [&_svg]:text-ice-blue">
                      {f.icon}
                      {f.text}
                    </li>
                  ))}
                </ul>
              </div>
              <Favorite type="stays" id={data.id!} title={data.name ?? ''} />
              <ShareButtons title={data.name ?? ''} price={data.priceFrom != null ? t('money.perNight', { price: money.long(data.priceFrom) }) : ''} sharePath={`/share/stays/${data.id}`} />
            </div>
          </div>
          {data.description ? <p className="max-w-prose font-body text-body-lg">{data.description}</p> : null}
          <MapLink latitude={data.latitude} longitude={data.longitude} />
        </div>
      </section>

      <section className="stay-availability bg-teal-deep py-12 text-on-teal-deep" aria-labelledby="rooms-title">
        <div className={cn(container, 'flex flex-col gap-6')}>
          <aside className="stay-picker">
            <h2 id="rooms-title" className="font-headline text-headline-md uppercase">
              {t('stayPage.rooms')}
            </h2>
            <div className="flex flex-wrap items-center gap-4">
              <DatesField
                className="w-72"
                label={t('stayCatalog.dates')}
                placeholder={t('stayPage.pickDates')}
                from={query.checkIn}
                to={query.checkOut}
                onChange={(checkIn, checkOut) => update({ checkIn, checkOut })}
              />
              <div className="w-64 rounded-field border border-white/25 bg-white/10 px-4">
                <Stepper title={t('stayCatalog.guests')} value={guests} min={1} max={20} onChange={(v) => update({ guests: v })} />
              </div>
            </div>
          {datesError ? (
            <p role="alert" className="rounded-field border border-dashed border-ice-blue/60 bg-white/5 p-4 font-body text-body-md">
              {datesError}
            </p>
          ) : !datesSet ? (
            <p className="font-body text-body-md text-sky-light">{t('stayPage.datesHint')}</p>
          ) : null}

          </aside>
          <ul className={cn('flex flex-col gap-3 transition-opacity', stay.isFetching && 'opacity-60')} aria-busy={stay.isFetching}>
            {rooms.map((room) => (
              <li key={room.id}>
                <RoomRow stayId={data.id!} room={room} nights={nights} guests={guests} checkIn={datesSet ? query.checkIn : undefined} checkOut={datesSet ? query.checkOut : undefined} />
              </li>
            ))}
          </ul>

          <div className="grid grid-cols-2 gap-4">
            <p className="flex items-start gap-3 rounded-lg border border-white/20 bg-white/10 p-4 font-body text-body-md">
              <Phone className="mt-0.5 size-5 shrink-0 text-ice-blue" aria-hidden />
              {t('stayPage.phoneAfterPay')}
            </p>
            <p className="flex items-start gap-3 rounded-lg border border-white/20 bg-white/10 p-4 font-body text-body-md">
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-ice-blue" aria-hidden />
              {t('stayPage.cancelRules')}
            </p>
          </div>
        </div>
      </section>
    </>
  );
}

function RoomRow({ stayId, room, nights, guests, checkIn, checkOut }: { stayId: string; room: StayRoom; nights: number; guests: number; checkIn?: string; checkOut?: string }) {
  const { t } = useTranslation();
  const money = useMoney();
  const signedIn = useToken((s) => Boolean(s.token));
  const capacity = room.capacity ?? 1;
  // Комнат нужно столько, чтобы все гости поместились.
  const roomsNeeded = Math.max(1, Math.ceil(guests / capacity));
  const free = room.freeRooms;
  const enough = free == null || free >= roomsNeeded;
  const price = checkIn ? stayPrice(room.pricePerNight ?? 0, nights, roomsNeeded, daysBefore(checkIn)) : null;

  const params = new URLSearchParams({ stay: stayId, guests: String(guests), rooms: String(roomsNeeded) });
  if (checkIn && checkOut) {
    params.set('checkIn', checkIn);
    params.set('checkOut', checkOut);
  }
  const bookUrl = `/book/stay/${room.id}?${params}`;

  return (
    <article data-surface="light" className="flex flex-wrap items-center gap-x-6 gap-y-4 rounded-lg border border-light-outline-variant bg-light-surface-container-lowest p-5 text-light-on-surface">
      <div className="flex min-w-[16rem] flex-1 flex-col gap-1">
        <h3 className="flex items-center gap-2 font-title text-title-lg">
          <BedDouble className="size-5 text-lake" aria-hidden />
          {room.name}
        </h3>
        <p className="flex flex-wrap items-center gap-x-4 font-body text-body-md text-light-on-surface-variant">
          <span className="flex items-center gap-1.5">
            <Users className="size-4" aria-hidden />
            {t('stayPage.capacity', { count: capacity })}
          </span>
          <span>{free != null ? t('stayPage.free', { count: free, total: room.quantity }) : t('stayPage.total', { count: room.quantity })}</span>
        </p>
        {roomsNeeded > 1 ? <p className="font-body text-body-sm text-light-on-surface-variant">{t('stayPage.roomsNeeded', { count: roomsNeeded, guests })}</p> : null}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-0.5 text-right">
        <span className="font-headline text-title-md tabular-nums text-lake">{t('money.perNight', { price: money.long(room.pricePerNight ?? 0) })}</span>
        <ApproxPriceTag prices={room.approxPrices} className="font-body text-body-sm text-light-on-surface-variant" />
        {price ? (
          <span className="font-body text-body-md tabular-nums" data-testid="room-total">
            {t('stayPage.totalFor', { count: nights, price: money.short(price.total) })}
          </span>
        ) : null}
      </div>
      <div className="w-56 shrink-0">
        {!enough ? (
          <p className="font-label text-label-md text-light-on-surface-variant">{t('stayPage.noRooms')}</p>
        ) : signedIn ? (
          <Link to={bookUrl} className={buttonClass('primary', 'lg', 'w-full')}>
            {t('stayPage.book')}
          </Link>
        ) : (
          <Link to={`/login?returnTo=${encodeURIComponent(bookUrl)}`} className={buttonClass('primary', 'lg', 'w-full')}>
            <LogIn className="size-5" aria-hidden />
            {t('stayPage.loginToBook')}
          </Link>
        )}
      </div>
    </article>
  );
}
