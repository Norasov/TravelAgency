import { Photo } from '@/components/Photo';
import { listingImage } from '@/lib/listingImage';
import { useEffect, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { AlertTriangle, ArrowLeft, ArrowRight, Check, ChevronRight, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useLocation, useParams, useSearchParams } from 'react-router';
import { useMe } from '@/api/auth';
import { ApiError } from '@/api/client';
import { MY_BOOKINGS_KEY } from '@/api/bookings';
import { queryClient } from '@/api/queryClient';
import { createStayBooking, nightsBetween, stayPrice, useStay, type StayBooking } from '@/api/stays';
import { useMoney } from '@/components/Money';
import { DatesField } from '@/components/DatesField';
import { ErrorState } from '@/components/ErrorState';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { fieldShellClass } from '@/components/ui/Field';
import { Stepper } from '@/components/ui/Stepper';
import { cn } from '@/lib/cn';
import { formatDay, parseDateOnly } from '@/lib/format';
import { daysBefore, penaltySchedule } from '@/lib/penalties';
import { usePrefs } from '@/lib/prefs';
import { useToken } from '@/lib/token';
import { Countdown } from './Countdown';

const container = 'mx-auto w-full max-w-7xl px-6 xl:px-12';
const MAX_NIGHTS = 30;

/**
 * Бронь гостевого дома Э-2.2 (ФФ-2.3): даты, комнаты, гости → итог и условия отмены → готово.
 * Всё в адресе (/book/stay/:roomId?stay=…&checkIn=…&checkOut=…&rooms=…&guests=…&step=2): «Назад» и обновление страницы ничего не теряют.
 */
export function BookStayPage() {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const money = useMoney();
  const location = useLocation();
  const { roomId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const signedIn = useToken((s) => Boolean(s.token));
  const me = useMe();
  const stayId = params.get('stay') ?? '';
  const checkIn = params.get('checkIn') ?? undefined;
  const checkOut = params.get('checkOut') ?? undefined;
  const stay = useStay(stayId, checkIn, checkOut);
  const [comment, setComment] = useState('');
  const [agree, setAgree] = useState(false);
  const [done, setDone] = useState<StayBooking | null>(null);

  useEffect(() => {
    document.title = `${t('stayBooking.title')} — TravelAgency`;
  }, [t]);

  const room = stay.data?.rooms?.find((r) => r.id === roomId);
  const capacity = room?.capacity ?? 1;
  const nights = checkIn && checkOut ? nightsBetween(checkIn, checkOut) : 0;
  const datesOk = nights > 0 && nights <= MAX_NIGHTS && !(stay.isError && stay.data);
  const maxRooms = Math.min(room?.quantity ?? 1, room?.freeRooms ?? room?.quantity ?? 1, 20);
  const rooms = Math.min(Math.max(1, Number(params.get('rooms')) || 1), Math.max(1, maxRooms));
  const guests = Math.min(Math.max(1, Number(params.get('guests')) || 1), capacity * rooms);
  const price = room && datesOk ? stayPrice(room.pricePerNight ?? 0, nights, rooms, daysBefore(checkIn!)) : null;
  const noRooms = room?.freeRooms === 0;
  const step = params.get('step') === '2' && price && !noRooms ? 2 : 1;

  const set = (patch: Record<string, string | undefined>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(patch)) {
          if (v === undefined) next.delete(k);
          else next.set(k, v);
        }
        return next;
      },
      { replace: !('step' in patch) },
    );

  const send = useMutation({
    mutationFn: () => createStayBooking({ roomId, checkIn: checkIn!, checkOut: checkOut!, roomsCount: rooms, guestsCount: guests, manualDiscountPercent: 0, comment: comment.trim() || null }),
    onSuccess: (booking) => {
      void queryClient.invalidateQueries({ queryKey: MY_BOOKINGS_KEY });
      void queryClient.invalidateQueries({ queryKey: ['stay', stayId] });
      setDone(booking);
      window.scrollTo({ top: 0 });
    },
  });

  if (!signedIn) return <Navigate to={`/login?returnTo=${encodeURIComponent(location.pathname + location.search)}`} replace />;

  const shell = (children: React.ReactNode) => (
    <section className="bg-lapis py-section text-on-lapis">
      <div className={cn(container, 'flex flex-col items-start gap-4')}>{children}</div>
    </section>
  );
  if (!stayId) {
    return shell(
      <>
        <h1 className="font-headline text-headline-lg uppercase">{t('stayBooking.noRoom')}</h1>
        <ButtonLink to="/stays">{t('stayPage.toCatalog')}</ButtonLink>
      </>,
    );
  }
  if (me.isError || (stay.isError && !stay.data)) {
    return shell(<ErrorState error={me.error ?? stay.error} onRetry={() => void Promise.all([me.refetch(), stay.refetch()])} />);
  }
  if (!me.data || !stay.data) return shell(<div className="h-64 w-full animate-pulse rounded-pill bg-white/10" aria-busy />);
  if (!room) {
    return shell(
      <>
        <h1 className="font-headline text-headline-lg uppercase">{t('stayBooking.noRoom')}</h1>
        <ButtonLink to="/stays">{t('stayPage.toCatalog')}</ButtonLink>
      </>,
    );
  }
  if (!me.data.roles.includes('Client')) {
    return shell(
      <>
        <h1 className="font-headline text-headline-lg uppercase">{t('booking.onlyClient')}</h1>
        <p className="max-w-prose font-body text-body-lg text-sky-light">{t('booking.onlyClientText')}</p>
      </>,
    );
  }
  if (done) return <StayDone booking={done} />;

  const day = (v: string) => formatDay(parseDateOnly(v), language);
  const steps = [t('stayBooking.step.params'), t('booking.step.review'), t('booking.step.done')];
  const sendError = send.error instanceof ApiError && !send.error.isNetwork && send.error.status < 500 ? send.error : null;

  return (
    <>
      <section className="bg-lapis text-on-lapis">
        <div className={cn(container, 'flex flex-col gap-5 py-10')}>
          <nav aria-label={t('tourPage.breadcrumbs')}>
            <ol className="flex flex-wrap items-center gap-1.5 font-body text-body-sm text-sky-light">
              <li>
                <Link to="/stays" className="hover:text-sky-accent">
                  {t('nav.stays')}
                </Link>
              </li>
              <ChevronRight className="size-4" aria-hidden />
              <li>
                <Link to={`/stays/${stayId}${checkIn && checkOut ? `?checkIn=${checkIn}&checkOut=${checkOut}&guests=${guests}` : ''}`} className="hover:text-sky-accent">
                  {stay.data.name}
                </Link>
              </li>
            </ol>
          </nav>
          <h1 className="font-headline text-headline-lg uppercase">{t('stayBooking.title')}</h1>
          <ol className="grid grid-cols-3 gap-3" aria-label={t('booking.stepsLabel')}>
            {steps.map((label, i) => {
              const n = i + 1;
              const state = n < step ? 'done' : n === step ? 'current' : 'next';
              return (
                <li
                  key={label}
                  aria-current={state === 'current' ? 'step' : undefined}
                  className={cn(
                    'flex items-center gap-3 rounded-field border px-4 py-3 font-label text-label-md',
                    state === 'current' ? 'border-sky-accent bg-sky-accent/15' : 'border-white/15',
                    state === 'next' && 'text-sky-light',
                  )}
                >
                  <span className={cn('flex size-7 shrink-0 items-center justify-center rounded-full font-label text-label-sm', state === 'done' ? 'bg-sky-accent text-on-sky-accent' : 'bg-white/10')}>
                    {state === 'done' ? <Check className="size-4" strokeWidth={2.5} aria-hidden /> : n}
                  </span>
                  <span className="min-w-0">{label}</span>
                  {state === 'done' ? <span className="sr-only">{t('booking.stepDone')}</span> : null}
                </li>
              );
            })}
          </ol>
        </div>
      </section>

      <section className="bg-teal-deep py-12 text-on-teal-deep">
        <div className={cn(container, 'grid grid-cols-12 items-start gap-6 xl:gap-8')}>
          <div className="col-span-7 flex min-w-0 flex-col gap-6 rounded-pill border border-white/20 bg-white/10 p-6 xl:col-span-8 xl:p-8">
            {step === 1 ? (
              <>
                <h2 className="font-headline text-headline-sm uppercase">{t('stayBooking.paramsTitle')}</h2>
                <DatesField
                  label={t('stayCatalog.dates')}
                  placeholder={t('stayPage.pickDates')}
                  from={checkIn}
                  to={checkOut}
                  onChange={(from, to) => set({ checkIn: from, checkOut: to })}
                />
                {stay.isError && stay.error instanceof ApiError ? (
                  <p role="alert" className="font-body text-body-md">
                    {stay.error.message}
                  </p>
                ) : nights > MAX_NIGHTS ? (
                  <p role="alert" className="font-body text-body-md">
                    {t('stayBooking.maxNights', { count: MAX_NIGHTS })}
                  </p>
                ) : null}
                <div className="flex flex-col divide-y divide-white/15">
                  <Stepper
                    title={t('stayBooking.rooms')}
                    hint={room.freeRooms != null ? t('stayPage.free', { count: room.freeRooms, total: room.quantity }) : t('stayPage.total', { count: room.quantity })}
                    value={rooms}
                    min={1}
                    max={Math.max(1, maxRooms)}
                    onChange={(v) => set({ rooms: String(v) })}
                  />
                  <Stepper
                    title={t('stayCatalog.guests')}
                    hint={t('stayBooking.guestsHint', { count: capacity * rooms })}
                    value={guests}
                    min={1}
                    max={capacity * rooms}
                    onChange={(v) => set({ guests: String(v) })}
                  />
                </div>
                {noRooms ? (
                  <p role="alert" className="rounded-field border border-dashed border-ice-blue/60 bg-white/5 p-4 font-body text-body-md">
                    {t('stayPage.noRooms')}{' '}
                    <Link to={`/stays/${stayId}`} className="font-label underline underline-offset-4 hover:text-sky-accent">
                      {t('stayBooking.otherRooms')}
                    </Link>
                  </p>
                ) : null}
                <div className="flex justify-end">
                  <Button size="lg" icon={<ArrowRight strokeWidth={2} />} disabled={!price || noRooms} onClick={() => set({ step: '2' })}>
                    {t('booking.toReview')}
                  </Button>
                </div>
              </>
            ) : (
              <>
                <h2 className="font-headline text-headline-sm uppercase">{t('booking.reviewTitle')}</h2>
                <section aria-labelledby="stay-cancel" className="rounded-lg border border-white/20 bg-white/5 p-5">
                  <h3 id="stay-cancel" className="mb-1 flex items-center gap-2 font-title text-title-md">
                    <ShieldCheck className="size-5 text-sky-accent" aria-hidden />
                    {t('booking.cancelTitle')}
                  </h3>
                  <p className="mb-3 font-body text-body-sm text-sky-light">{t('stayBooking.cancelLead')}</p>
                  <table className="w-full font-body text-body-md">
                    <caption className="sr-only">{t('booking.cancelTitle')}</caption>
                    <thead>
                      <tr className="text-left font-label text-label-sm text-sky-light">
                        <th scope="col" className="pb-2 font-normal">
                          {t('booking.cancelWhen')}
                        </th>
                        <th scope="col" className="pb-2 text-right font-normal">
                          {t('booking.cancelPenalty')}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {penaltySchedule('Guesthouse', checkIn!).map((row) => (
                        <tr key={row.to} className="border-t border-white/10">
                          <td className="py-2">
                            {row.from ? t('booking.period', { from: day(row.from), to: day(row.to) }) : t('booking.until', { to: day(row.to) })}
                          </td>
                          <td className="py-2 text-right tabular-nums">
                            {row.percent === 0 ? t('booking.free') : `${row.percent} % · ${money.short(Math.round((price!.total * row.percent) / 100))}`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="mt-3 font-body text-body-sm text-sky-light">{t('myBookings.newNoPenalty')}</p>
                </section>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-sky-light">{t('booking.comment')}</span>
                  <textarea
                    value={comment}
                    maxLength={1000}
                    rows={3}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder={t('stayBooking.commentHint')}
                    className={cn(fieldShellClass(false, 'h-auto py-3'), 'w-full resize-y font-body text-body-md text-on-lapis outline-none placeholder:text-white/80')}
                  />
                </label>
                <Checkbox label={t('booking.agree')} checked={agree} onChange={(e) => setAgree(e.target.checked)} />
                {send.isError ? (
                  <div role="alert" className="rounded-field border border-dashed border-ice-blue/60 bg-white/5 p-4 font-body text-body-md">
                    {sendError ? sendError.message : t(send.error instanceof ApiError && send.error.isNetwork ? 'errors.network' : 'errors.generic')}{' '}
                    {sendError?.status === 409 ? (
                      <Link to={`/stays/${stayId}`} className="font-label underline underline-offset-4 hover:text-sky-accent">
                        {t('stayBooking.otherRooms')}
                      </Link>
                    ) : null}
                  </div>
                ) : null}
                <div className="flex justify-between gap-3">
                  <Button variant="secondary" icon={<ArrowLeft strokeWidth={2} />} onClick={() => set({ step: undefined })}>
                    {t('booking.back')}
                  </Button>
                  <Button size="lg" icon={<Check strokeWidth={2} />} disabled={!agree || send.isPending} aria-busy={send.isPending || undefined} onClick={() => send.mutate()}>
                    {send.isPending ? t('booking.sending') : t('booking.submit', { amount: money.short(price!.prepayment) })}
                  </Button>
                </div>
              </>
            )}
          </div>

          <aside className="col-span-5 xl:col-span-4" aria-label={t('booking.summary')}>
            <div className="flex flex-col gap-4 rounded-pill bg-white p-6 text-light-on-surface" data-surface="light">
              <div className="booking-cover">
                <Photo src={listingImage(stay.data.imageUrl, stay.data.name ?? '', 'stays')} alt="" sizes="100px" className="h-16 w-24 rounded-lg" />
                <h2 className="font-title text-title-lg">{stay.data.name}</h2>
              </div>
              <dl className="flex flex-col gap-2 font-body text-body-md">
                <Row label={t('booking.room')} value={room.name ?? ''} />
                {checkIn && checkOut && datesOk ? <Row label={t('booking.dates')} value={`${day(checkIn)} — ${day(checkOut)}`} /> : null}
                {datesOk ? <Row label={t('stayBooking.nights')} value={t('stayCatalog.forNights', { count: nights })} /> : null}
                <Row label={t('stayBooking.rooms')} value={String(rooms)} />
                <Row label={t('stayCatalog.guests')} value={String(guests)} />
                <Row label={t('stayBooking.pricePerNight')} value={money.short(room.pricePerNight ?? 0)} />
              </dl>
              <div className="border-t border-light-outline-variant pt-4">
                {price ? (
                  <>
                    <div className="flex flex-col">
                      <span className="font-title text-title-md">{t('calc.total')}</span>
                      <span className="font-headline text-headline-sm tabular-nums text-lake" data-testid="stay-total">
                        {money.short(price.total)}
                      </span>
                    </div>
                    <div className="mt-2 flex justify-between gap-3 font-body text-body-md">
                      <span>{t('stayBooking.prepayment', { percent: price.prepaymentPercent })}</span>
                      <span className="tabular-nums" data-testid="stay-prepayment">
                        {money.short(price.prepayment)}
                      </span>
                    </div>
                  </>
                ) : (
                  <p className="font-body text-body-md text-light-on-surface-variant">{t('stayPage.datesHint')}</p>
                )}
              </div>
              <p className="flex items-start gap-2 font-body text-body-sm text-light-on-surface-variant">
                <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                {t('stayBooking.hold24')}
              </p>
            </div>
          </aside>
        </div>
      </section>
    </>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-light-on-surface-variant">{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  );
}

/** «Готово» (ФФ-2.3): номер, предоплата и предупреждение, что без неё бронь сгорит через 24 часа. */
function StayDone({ booking }: { booking: StayBooking }) {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const money = useMoney();
  const expires = new Date(booking.expiresAt!);
  const time = `${formatDay(expires, language)} ${expires.toLocaleTimeString(language === 'en' ? 'en-GB' : 'ru-RU', { hour: '2-digit', minute: '2-digit' })}`;
  return (
    <section className="bg-lapis py-section text-on-lapis">
      <div className={cn(container, 'grid grid-cols-12 gap-8')}>
        <div className="col-span-7 flex flex-col items-start gap-5" role="status">
          <span className="flex size-14 items-center justify-center rounded-full bg-sky-accent text-on-sky-accent">
            <Check className="size-8" strokeWidth={2.5} aria-hidden />
          </span>
          <h1 className="font-headline text-headline-lg uppercase">{t('booking.doneTitle')}</h1>
          <p className="font-body text-body-lg text-sky-light">
            {t('booking.doneNumber')}{' '}
            <span className="font-label text-title-lg text-on-lapis" data-testid="booking-number">
              {booking.number}
            </span>
          </p>
          <p className="flex max-w-prose items-start gap-3 rounded-field border border-ice-blue/60 bg-white/5 p-4 font-body text-body-lg">
            <AlertTriangle className="mt-1 size-5 shrink-0 text-ice-blue" aria-hidden />
            {t('stayBooking.doneWarning', { amount: money.short(booking.prepaymentAmount ?? 0), date: time })}
          </p>
          <div className="flex flex-wrap gap-3">
            <ButtonLink to={`/account/bookings/stay/${booking.id}`} size="lg">
              {t('booking.openBooking')}
            </ButtonLink>
            <ButtonLink to="/account/bookings" variant="secondary" size="lg">
              {t('booking.myBookings')}
            </ButtonLink>
          </div>
        </div>
        <div className="col-span-5 flex flex-col gap-4 rounded-pill border border-white/20 bg-white/10 p-6">
          <p className="font-label text-label-md text-sky-light">{t('booking.timeLeft')}</p>
          <Countdown to={expires} className="font-headline text-headline-md tabular-nums" />
          <div className="border-t border-white/15 pt-4">
            <p className="font-title text-title-md">{t('booking.howToPay')}</p>
            <ul className="mt-2 flex list-disc flex-col gap-1 pl-5 font-body text-body-md text-sky-light">
              <li>{t('booking.payOffice')}</li>
              <li>{t('booking.payTransfer')}</li>
            </ul>
            <p className="mt-3 font-body text-body-sm text-sky-light">{t('stayBooking.phoneAfter')}</p>
          </div>
          <div className="flex justify-between gap-3 border-t border-white/15 pt-4 font-body text-body-md">
            <span>{t('calc.total')}</span>
            <span className="tabular-nums">{money.short(booking.totalAmount ?? 0)}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
