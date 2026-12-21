import { Itinerary } from './Itinerary';
import { listingGallery } from '@/lib/listingImage';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, Check, ChevronRight, Copy, Hotel, Languages, MapPin, Moon, Send, Share2, Star, UserRound, Users } from 'lucide-react';
import { itemClass, MenuItem, PopoverMenu } from '@/components/layout/PopoverMenu';
import { useTranslation } from 'react-i18next';
import { Link, useParams, useSearchParams } from 'react-router';
import { Photo } from '@/components/Photo';
import { ErrorState } from '@/components/ErrorState';
import { ApproxPriceTag, useMoney } from '@/components/Money';
import { ButtonLink } from '@/components/ui/Button';
import { ApiError } from '@/api/client';
import { useRoomTypes, useTour, useTourDepartures, type Departure } from '@/api/tours';
import { formatDay, parseDateOnly, weekdayName } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';
import { cn } from '@/lib/cn';
import { useStickyTop } from '@/lib/useStickyTop';
import { altitudeOf } from '@/features/home/altitudes';
import { Calculator, departureBlock, type CalcState } from './Calculator';

const container = 'mx-auto w-full max-w-7xl px-6 xl:px-12';

/** Состояние калькулятора — в адресе: ссылкой можно поделиться, а после входа вернуться к тем же параметрам (ФФ-1.4). */
function useCalcState(departures: Departure[] | undefined, hasHotel: boolean, domestic: boolean) {
  const [params, setParams] = useSearchParams();
  const roomTypes = useRoomTypes();
  const standard = roomTypes.data?.slice().sort((a, b) => (a.priceCoefficient ?? 1) - (b.priceCoefficient ?? 1))[0]?.id;
  const firstBookable = departures?.find((d) => !departureBlock(d, domestic))?.id;
  const n = (key: string, fallback: number) => {
    const v = Number(params.get(key));
    return params.has(key) && Number.isFinite(v) ? v : fallback;
  };
  const state: CalcState = {
    departureId: params.get('departure') ?? firstBookable,
    roomTypeId: hasHotel ? (params.get('room') ?? standard) : undefined,
    mealPlanId: params.get('meal') ?? undefined,
    adults: Math.max(1, n('adults', 2)),
    children: Math.max(0, n('children', 0)),
    infants: Math.max(0, n('infants', 0)),
    services: params.get('services')?.split(',').filter(Boolean) ?? [],
  };
  const update = useCallback(
    (patch: Partial<CalcState>) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          const set = (key: string, value: string | number | undefined) => (value === undefined || value === '' ? next.delete(key) : next.set(key, String(value)));
          if ('departureId' in patch) set('departure', patch.departureId);
          if ('roomTypeId' in patch) set('room', patch.roomTypeId);
          if ('mealPlanId' in patch) set('meal', patch.mealPlanId);
          if ('adults' in patch) set('adults', patch.adults);
          if ('children' in patch) set('children', patch.children || undefined);
          if ('infants' in patch) set('infants', patch.infants || undefined);
          if ('services' in patch) set('services', patch.services?.join(',') || undefined);
          return next;
        },
        { replace: true, preventScrollReset: true, flushSync: true },
      ),
    [setParams],
  );
  return { state, update };
}

export function ShareButtons({ title, price, sharePath }: { title: string; price: string; sharePath: string }) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);
  const url = `${window.location.origin}${sharePath}`;
  const text = t('tourPage.shareText', { title, price });
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2500);
    return () => window.clearTimeout(timer);
  }, [copied]);
  // Одна кнопка вместо трёх (просьба владельца): способы отправки — в меню.
  return (
    <div className="flex items-center">
      <PopoverMenu
        label={t('tourPage.share')}
        triggerLabel={copied ? t('tourPage.copied') : t('tourPage.share')}
        trigger={
          <span className="inline-flex items-center gap-2 font-label text-label-md">
            {copied ? <Check className="size-4 text-sky-accent" aria-hidden /> : <Share2 className="size-4 text-ice-blue" aria-hidden />}
            {copied ? t('tourPage.copied') : t('tourPage.share')}
          </span>
        }
      >
        {(close) => (
          <>
            <MenuItem
              icon={<Copy />}
              onSelect={() => {
                close();
                void navigator.clipboard?.writeText(url).then(() => setCopied(true));
              }}
            >
              {t('tourPage.copyLink')}
            </MenuItem>
            {[
              [t('tourPage.whatsapp'), `https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`],
              [t('tourPage.telegram'), `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`],
            ].map(([name, href]) => (
              <a key={name} href={href} target="_blank" rel="noreferrer noopener" role="menuitem" tabIndex={-1} onClick={close} className={itemClass}>
                <Send className="size-[18px] text-ice-blue" aria-hidden />
                {name}
              </a>
            ))}
          </>
        )}
      </PopoverMenu>
      <span className="sr-only" aria-live="polite">
        {copied ? t('tourPage.copied') : ''}
      </span>
    </div>
  );
}

/** Галерея: крупное фото и до четырёх маленьких (Б-2: фото из Photos, первое — главное). */
export function Gallery({ photos, title }: { photos: string[]; title: string }) {
  const { t } = useTranslation();
  const [selected, setActive] = useState(0);
  const list = photos.length ? photos : [''];
  const active = Math.min(selected, list.length - 1);
  return (
    <section aria-label={t('tourPage.gallery')} className="listing-gallery flex flex-col gap-3">
      <Photo key={list[active]} src={list[active] || null} alt={title} eager sizes="(min-width: 1280px) 60vw, 66vw" className="h-[clamp(280px,32vw,440px)] w-full max-w-full rounded-xl" />
      {list.length > 1 ? (
        <div className="grid grid-cols-5 gap-3">
          {list.map((src, i) => (
            <button
              key={src}
              type="button"
              onClick={() => setActive(i)}
              aria-label={t('tourPage.photo', { n: i + 1, total: list.length })}
              aria-pressed={i === active}
              className={cn('overflow-hidden rounded-field border-2', i === active ? 'border-sky-accent' : 'border-transparent opacity-80 hover:opacity-100')}
            >
              <Photo src={src} alt="" sizes="200px" className="h-20 w-full" />
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function DepartureRow({ d, chosen, domestic, onChoose }: { d: Departure; chosen: boolean; domestic: boolean; onChoose: () => void }) {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const money = useMoney();
  const block = departureBlock(d, domestic);
  const start = parseDateOnly(d.startDate!);
  return (
    <li
      className={cn(
        'flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border px-4 py-3',
        chosen ? 'border-sky-accent bg-white/15' : 'border-white/20 bg-white/10',
        block && 'opacity-70',
      )}
    >
      <div className="min-w-[140px] flex-1">
        <p className="font-title text-title-md">
          {formatDay(start, language, false)} — {formatDay(parseDateOnly(d.endDate!), language)}
        </p>
        <p className="font-body text-body-sm text-sky-light">{weekdayName(start, language)}</p>
      </div>
      <div className="shrink-0">
        {block ? (
          <p className="font-body text-body-sm text-sky-light">{t(`tourPage.${block}`)}</p>
        ) : (
          <span className="inline-flex whitespace-nowrap rounded-full bg-sky-light px-3 py-1 font-label text-label-sm text-on-sky-light">{t('tour.seatsLeft', { count: d.freeSeats })}</span>
        )}
      </div>
      <div className="flex shrink-0 flex-col items-end">
        <span className="whitespace-nowrap font-title text-title-md tabular-nums">{money.short(d.priceFrom ?? 0)}</span>
        <ApproxPriceTag prices={d.approxPrices} className="font-body text-body-sm text-sky-light" />
      </div>
      <div className="flex shrink-0 justify-end">
        <button
          type="button"
          disabled={Boolean(block)}
          aria-pressed={chosen}
          onClick={onChoose}
          className={cn(
            'min-h-[44px] rounded-field px-3 font-label text-label-md transition-colors disabled:cursor-not-allowed',
            chosen ? 'bg-sky-accent text-on-sky-accent' : 'border border-white/25 hover:bg-white/10 disabled:opacity-50',
          )}
        >
          {chosen ? t('tourPage.chosen') : t('tourPage.choose')}
        </button>
      </div>
    </li>
  );
}

function TourSkeleton() {
  return (
    <div className="bg-lapis py-10" aria-busy>
      <div className={cn(container, 'flex flex-col gap-4')}>
        <div className="h-4 w-60 rounded-sm bg-white/10" />
        <div className="h-12 w-2/3 rounded-sm bg-white/10" />
        <div className="h-[360px] w-full rounded-xl bg-white/10" />
      </div>
    </div>
  );
}

/** Карточка тура Э-1.4 (ФФ-1.3): галерея, описание, «Что входит», отель, выезды и калькулятор справа. */
export function TourPage() {
  const { id = '' } = useParams();
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const money = useMoney();
  const tour = useTour(id);
  const departures = useTourDepartures(id);
  const departuresRef = useRef<HTMLElement>(null);
  const [stickyRef, stickyTop] = useStickyTop<HTMLElement>();

  const list = useMemo(() => {
    const all = departures.data ?? tour.data?.nearestDepartures ?? [];
    return all.slice().sort((a, b) => (a.startDate ?? '').localeCompare(b.startDate ?? ''));
  }, [departures.data, tour.data]);
  const { state, update } = useCalcState(departures.data, Boolean(tour.data?.hotelId), Boolean(tour.data?.isDomestic));

  useEffect(() => {
    if (tour.data?.title) document.title = `${tour.data.title} — TravelAgency`;
  }, [tour.data?.title]);

  if (tour.isPending) return <TourSkeleton />;
  if (tour.isError) {
    if (tour.error instanceof ApiError && (tour.error.status === 404 || tour.error.status === 400)) {
      return (
        <section className="bg-lapis py-section">
          <div className={cn(container, 'flex flex-col items-start gap-4')}>
            <h1 className="font-headline text-headline-lg uppercase">{t('tourPage.notFound')}</h1>
            <p className="max-w-prose font-body text-body-lg text-sky-light">{t('tourPage.notFoundText')}</p>
            <ButtonLink to="/tours">{t('tourPage.toCatalog')}</ButtonLink>
          </div>
        </section>
      );
    }
    return (
      <section className="bg-lapis py-section">
        <div className={container}>
          <ErrorState error={tour.error} onRetry={() => void tour.refetch()} />
        </div>
      </section>
    );
  }

  const data = tour.data;
  const altitude = data.isDomestic ? (data.altitudeMeters ?? altitudeOf(data.destinationName)) : undefined;
  const included = (data.included ?? '')
    .split(/[\n;]|,(?![^(]*\))/)
    .map((s) => s.trim())
    .filter(Boolean);
  const guideLanguages = data.guideLanguages
    ?.split(',')
    .filter(Boolean)
    .map((l) => t(`guideLanguages.${l}`, { defaultValue: l }))
    .join(', ');
  const locationLabel = data.isDomestic ? data.destinationName : `${data.destinationName}, ${data.countryName}`;
  const facts = [
    { icon: <Moon />, text: data.nights ? t('catalog.nights', { count: data.nights }) : t('tour.days', { count: 1 }) },
    { icon: <CalendarDays />, text: t(`tourTypes.${data.tourType}`) },
    data.hotelName ? { icon: <Hotel />, text: `${data.hotelName}${data.hotelStars ? ` · ${'★'.repeat(data.hotelStars)}` : ''}` } : null,
    guideLanguages ? { icon: <Languages />, text: t('tourPage.guideLanguages', { list: guideLanguages }) } : null,
    { icon: <UserRound />, text: data.partnerId ? <Link to={`/partners/${data.partnerId}`} className="hover:text-sky-accent hover:underline">{t('tourPage.organizer', { name: data.partnerName })}</Link> : t('tourPage.agency') },
    data.minParticipants ? { icon: <Users />, text: t('tourPage.minGroup', { count: data.minParticipants }) } : null,
  ].filter(Boolean) as Array<{ icon: React.ReactNode; text: React.ReactNode }>;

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
                <Link to={data.isDomestic ? '/weekend' : '/tours'} className="hover:text-sky-accent">
                  {data.isDomestic ? t('nav.weekend') : t('tourPage.catalog')}
                </Link>
              </li>
              <ChevronRight className="size-4" aria-hidden />
              <li aria-current="page" className="min-w-0 truncate text-on-lapis">
                {data.title}
              </li>
            </ol>
          </nav>

          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="flex min-w-0 max-w-4xl flex-col gap-3">
              <h1 className="break-words font-headline text-headline-lg uppercase">{data.title}</h1>
              <div className="flex items-center gap-2 text-body-md text-sky-light">
                <MapPin className="size-4 text-sky-accent" aria-hidden />
                {locationLabel}
              </div>
            </div>
            <ShareButtons title={data.title ?? ''} price={data.priceFrom != null ? t('money.from', { price: money.long(data.priceFrom) }) : ''} sharePath={`/share/tours/${data.id}`} />
          </div>

          <div className="relative">
            <Gallery photos={listingGallery(data.photos, data.imageUrl, data.title ?? '', 'tours')} title={data.title ?? ''} />
            {altitude ? (
              <span className="absolute left-4 top-4 rounded-full bg-ice-blue px-3 py-1 font-headline text-label-md text-on-ice-blue tabular-nums">
                {t('profile.meters', { value: new Intl.NumberFormat(language === 'en' ? 'en-US' : 'ru-RU').format(altitude) })}
              </span>
            ) : null}
          </div>
        </div>
      </section>

      <section className="bg-teal-deep py-12 text-on-teal-deep">
        <div className={cn(container, 'grid grid-cols-12 items-start gap-6 xl:gap-10')}>
          <div className="col-span-7 flex min-w-0 flex-col gap-10 xl:col-span-8">
            <ul className="tour-facts">
              {facts.map((f, i) => (
                <li key={i} className="flex items-center gap-2 font-body text-body-md text-sky-light [&_svg]:size-[18px] [&_svg]:shrink-0 [&_svg]:text-ice-blue">
                  {f.icon}
                  {f.text}
                </li>
              ))}
            </ul>
            {data.description ? (
              <section aria-labelledby="about-title" className="flex flex-col gap-3">
                <h2 id="about-title" className="font-headline text-headline-md uppercase">
                  {t('tourPage.about')}
                </h2>
                <Itinerary key={data.id} text={data.description} />
              </section>
            ) : null}

            {included.length ? (
              <section aria-labelledby="included-title" className="flex flex-col gap-3">
                <h2 id="included-title" className="font-headline text-headline-md uppercase">
                  {t('tourPage.included')}
                </h2>
                <ul className="grid grid-cols-2 gap-x-6 gap-y-2">
                  {included.map((item) => (
                    <li key={item} className="flex items-start gap-2 font-body text-body-md">
                      <Check className="mt-0.5 size-5 shrink-0 text-ice-blue" aria-hidden />
                      <span className="min-w-0 break-words">{item.charAt(0).toUpperCase() + item.slice(1)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section aria-labelledby="hotel-title" className="flex flex-col gap-3">
              <h2 id="hotel-title" className="font-headline text-headline-md uppercase">
                {t('tourPage.hotel')}
              </h2>
              {data.hotelName ? (
                <div className="flex items-center justify-between gap-4 rounded-lg border border-white/20 bg-white/10 p-5">
                  <div className="flex min-w-0 items-center gap-3">
                    <Hotel className="size-6 shrink-0 text-ice-blue" strokeWidth={1.75} aria-hidden />
                    <div className="min-w-0">
                      <p className="break-words font-title text-title-lg">{data.hotelName}</p>
                      <p className="font-body text-body-sm text-sky-light">
                        {data.destinationName}, {data.countryName}
                      </p>
                    </div>
                  </div>
                  {data.hotelStars ? (
                    <span role="img" className="flex shrink-0 items-center gap-0.5" aria-label={t('catalog.stars', { count: data.hotelStars })}>
                      {Array.from({ length: data.hotelStars }, (_, i) => (
                        <Star key={i} className="size-4 fill-ice-blue text-ice-blue" aria-hidden />
                      ))}
                    </span>
                  ) : null}
                </div>
              ) : (
                <p className="font-body text-body-md text-sky-light">{t('tourPage.noHotel')}</p>
              )}
              <Link to={`/destinations/${data.destinationId}`} className="self-start font-label text-label-md text-ice-blue underline underline-offset-4 hover:text-sky-accent">
                {t('tourPage.destination', { name: data.destinationName })}
              </Link>
            </section>

            <section ref={departuresRef} aria-labelledby="departures-title" className="flex scroll-mt-24 flex-col gap-3">
              <h2 id="departures-title" className="font-headline text-headline-md uppercase">
                {t('tourPage.departures')}
              </h2>
              {list.length === 0 ? (
                <p className="font-body text-body-md text-sky-light">{t('tourPage.departuresEmpty')}</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {list.map((d) => (
                    <DepartureRow key={d.id} d={d} chosen={d.id === state.departureId} domestic={Boolean(tour.data?.isDomestic)} onChoose={() => update({ departureId: d.id })} />
                  ))}
                </ul>
              )}
            </section>
          </div>

          <aside ref={stickyRef} style={{ top: stickyTop }} className="sticky col-span-5 min-w-0 xl:col-span-4" aria-label={t('calc.title')}>
            <Calculator
              tour={data}
              departures={list}
              state={state}
              onChange={update}
              onShowDepartures={() => departuresRef.current?.scrollIntoView({ block: 'start' })}
            />
          </aside>
        </div>
      </section>
    </>
  );
}
