import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, CalendarPlus, Check, Pencil, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { ApiError } from '@/api/client';
import { cancelBooking, MY_BOOKINGS_KEY, updateTourists, useBooking, type Booking, type CancelResult } from '@/api/bookings';
import { queryClient } from '@/api/queryClient';
import { useTour } from '@/api/tours';
import { ErrorState } from '@/components/ErrorState';
import { useMoney } from '@/components/Money';
import { StatusBadge, type BookingStatus } from '@/components/StatusBadge';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { FieldError, fieldShellClass } from '@/components/ui/Field';
import { Countdown } from '@/features/booking/Countdown';
import { TouristFields } from '@/features/booking/TouristFields';
import {
  categoryFor,
  emptyTourist,
  expectedCategories,
  personsText,
  toInput,
  validateTourists,
  type TouristDraft,
} from '@/features/booking/tourists';
import { cn } from '@/lib/cn';
import { formatDay, parseDateOnly } from '@/lib/format';
import { downloadIcs } from '@/lib/ics';
import { penaltyEstimate } from '@/lib/penalties';
import { usePrefs } from '@/lib/prefs';

const card = 'flex flex-col gap-4 rounded-pill border border-dark-outline-variant bg-dark-surface-container-low p-6';
const ACTIVE: BookingStatus[] = ['New', 'Confirmed', 'Paid'];

/** Детали брони Э-2.4 (ФФ-2.5, ФФ-2.6): состав, туристы, оплаты, история, календарь, отмена. */
export function BookingPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const booking = useBooking(id);

  useEffect(() => {
    if (booking.data?.number) document.title = `${booking.data.number} — TravelAgency`;
  }, [booking.data?.number]);

  if (booking.isError) {
    const missing = booking.error instanceof ApiError && (booking.error.status === 404 || booking.error.status === 400);
    return missing ? (
      <div className={cn(card, 'items-start')}>
        <h1 className="font-headline text-headline-md uppercase">{t('myBookings.notFound')}</h1>
        <ButtonLink to="/account/bookings">{t('layout.bookings')}</ButtonLink>
      </div>
    ) : (
      <ErrorState error={booking.error} onRetry={() => void booking.refetch()} />
    );
  }
  if (!booking.data) return <div className="h-96 animate-pulse rounded-pill bg-dark-surface-container-low" aria-busy />;
  return <BookingView booking={booking.data} />;
}

function BookingView({ booking: b }: { booking: Booking }) {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const money = useMoney();
  const status = b.status as BookingStatus;
  const [cancelled, setCancelled] = useState<CancelResult | null>(null);
  const day = (v: string) => formatDay(parseDateOnly(v), language);
  const dateTime = (v: string) =>
    `${formatDay(new Date(v), language)} ${new Date(v).toLocaleTimeString(language === 'en' ? 'en-GB' : 'ru-RU', { hour: '2-digit', minute: '2-digit' })}`;

  return (
    <div className="flex flex-col gap-6">
      <Link
        to="/account/bookings"
        className="flex min-h-[44px] items-center gap-2 self-start font-label text-label-md text-dark-on-surface-variant hover:text-sky-accent"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {t('layout.bookings')}
      </Link>
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <StatusBadge status={status} />
          <span className="font-label text-label-lg text-dark-on-surface-variant">{b.number}</span>
        </div>
        <h1 className="break-words font-headline text-headline-md uppercase">
          <Link to={`/tours/${b.tourId}`} className="hover:text-sky-accent">
            {b.tourTitle}
          </Link>
        </h1>
        <p className="font-body text-body-lg text-dark-on-surface-variant">
          {b.destinationName} · {day(b.startDate!)} — {day(b.endDate!)}
        </p>
      </header>

      {cancelled ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-field border border-sky-accent/60 bg-sky-accent/10 p-4 font-body text-body-md"
        >
          <Check className="mt-0.5 size-5 shrink-0 text-sky-accent" aria-hidden />
          <p>
            {t('myBookings.cancelDone', {
              penalty: money.short(cancelled.penaltyAmount ?? 0),
              refund: money.short(cancelled.refundAmount ?? 0),
            })}
          </p>
        </div>
      ) : null}

      <div className="grid grid-cols-12 items-start gap-6">
        <div className="col-span-7 flex min-w-0 flex-col gap-6 xl:col-span-8">
          <section className={card} aria-labelledby="b-params">
            <h2 id="b-params" className="font-title text-title-lg">
              {t('myBookings.params')}
            </h2>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-3 font-body text-body-md">
              <Item
                label={t('booking.who')}
                value={personsText(t, { adults: b.adultsCount, children: b.childrenCount, infants: b.infantsCount })}
              />
              {b.roomTypeName ? <Item label={t('booking.room')} value={b.roomTypeName} /> : null}
              <Item label={t('booking.meal')} value={b.mealPlanName ?? t('booking.noMeal')} />
              {b.services?.length ? <Item label={t('booking.services')} value={b.services.map((s) => s.name).join(', ')} /> : null}
              {b.comment ? <Item label={t('booking.comment')} value={b.comment} /> : null}
            </dl>
          </section>

          <TouristsSection booking={b} />

          {b.payments?.length ? (
            <section className={card} aria-labelledby="b-payments">
              <h2 id="b-payments" className="font-title text-title-lg">
                {t('myBookings.payments')}
              </h2>
              <ul className="flex flex-col divide-y divide-dark-outline-variant font-body text-body-md">
                {b.payments.map((p) => (
                  <li key={p.id} className="flex flex-wrap justify-between gap-3 py-2">
                    <span>
                      {dateTime(p.paidAt!)} · {t(`myBookings.method.${p.method}`)}
                    </span>
                    <span className="tabular-nums">
                      {p.type === 'Refund' ? '−' : ''}
                      {money.short(p.amount ?? 0)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {b.history?.length ? (
            <section className={card} aria-labelledby="b-history">
              <h2 id="b-history" className="font-title text-title-lg">
                {t('myBookings.history')}
              </h2>
              <ol className="flex flex-col gap-3">
                {b.history.map((h, i) => (
                  <li key={i} className="flex flex-wrap items-center gap-3 font-body text-body-md">
                    <span className="w-44 shrink-0 text-dark-on-surface-variant tabular-nums">{dateTime(h.changedAt!)}</span>
                    <StatusBadge status={h.toStatus as BookingStatus} />
                  </li>
                ))}
              </ol>
            </section>
          ) : null}
        </div>

        <aside className="col-span-5 flex min-w-0 flex-col gap-4 xl:col-span-4" aria-label={t('myBookings.money')}>
          <div className="flex flex-col gap-3 rounded-pill bg-white p-6 text-light-on-surface" data-surface="light">
            <dl className="flex flex-col gap-2 font-body text-body-md">
              <Money label={t('calc.total')} value={money.short(b.totalAmount ?? 0)} strong testId="b-total" />
              <Money label={t('myBookings.paid')} value={money.short(b.paidAmount ?? 0)} />
              {status === 'Cancelled' || status === 'Expired' ? null : (
                <Money label={t('myBookings.left')} value={money.short(b.debtAmount ?? 0)} testId="b-debt" />
              )}
              {b.penaltyAmount ? <Money label={t('myBookings.penalty')} value={money.short(b.penaltyAmount)} /> : null}
            </dl>
            {status === 'New' ? (
              <div className="rounded-field bg-light-surface-container-low p-4">
                <p className="font-label text-label-md">
                  {t('myBookings.prepayBy', { amount: money.short(b.prepaymentAmount ?? 0), date: dateTime(b.expiresAt!) })}
                </p>
                <Countdown to={new Date(b.expiresAt!)} className="mt-1 block font-title text-title-lg tabular-nums text-lake" />
                <p className="mt-2 font-body text-body-sm text-light-on-surface-variant">
                  {t('booking.payOffice')} {t('booking.payTransfer')}
                </p>
              </div>
            ) : null}
            {b.warnings?.length ? (
              <ul className="flex flex-col gap-1 rounded-field bg-light-surface-container-low p-4 font-body text-body-sm">
                {b.warnings.map((w) => (
                  <li key={w} className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 size-4 shrink-0 text-lake" aria-hidden />
                    {w}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          {ACTIVE.includes(status) ? (
            <Button variant="secondary" icon={<CalendarPlus strokeWidth={2} />} onClick={() => downloadIcs(b)}>
              {t('myBookings.calendar')}
            </Button>
          ) : null}
          {ACTIVE.includes(status) && !cancelled ? <CancelDialog booking={b} onDone={setCancelled} /> : null}
        </aside>
      </div>
    </div>
  );
}

function Item({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="font-label text-label-sm text-dark-on-surface-variant">{label}</dt>
      <dd className="break-words">{value}</dd>
    </div>
  );
}

function Money({ label, value, strong, testId }: { label: string; value: string; strong?: boolean; testId?: string }) {
  return (
    <div className={strong ? 'flex flex-col' : 'flex items-baseline justify-between gap-4'}>
      <dt className={strong ? 'font-title text-title-md' : 'text-light-on-surface-variant'}>{label}</dt>
      <dd className={cn('tabular-nums', strong && 'font-headline text-headline-sm text-lake')} data-testid={testId}>
        {value}
      </dd>
    </div>
  );
}

/** Туристы: смотреть всегда, исправлять — до полной оплаты (ФФ-2.5). */
function TouristsSection({ booking: b }: { booking: Booking }) {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const editable = b.status === 'New' || b.status === 'Confirmed';
  const counts = { adults: b.adultsCount ?? 0, children: b.childrenCount ?? 0, infants: b.infantsCount ?? 0 };
  const size = counts.adults + counts.children + counts.infants;
  const initial = (): TouristDraft[] => {
    const list = (b.tourists ?? []).map((x) => ({
      lastName: x.lastName ?? '',
      firstName: x.firstName ?? '',
      birthDate: x.birthDate ?? '',
      passportNumber: x.passportNumber ?? '',
      passportExpiry: x.passportExpiry ?? '',
    }));
    return [...list, ...Array.from({ length: Math.max(0, size - list.length) }, emptyTourist)].slice(0, size);
  };
  const [editing, setEditing] = useState(false);
  const [list, setList] = useState<TouristDraft[]>(initial);
  const [showErrors, setShowErrors] = useState(false);
  const check = validateTourists(list, counts, b.startDate!, b.endDate!, true);
  const save = useMutation({
    mutationFn: () =>
      updateTourists(
        b.id!,
        list.map((x) => toInput(x, true)),
      ),
    onSuccess: (updated) => {
      queryClient.setQueryData(['booking', b.id], updated);
      setEditing(false);
    },
  });
  const categories = expectedCategories(counts.adults, counts.children, counts.infants);

  return (
    <section className={card} aria-labelledby="b-tourists">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="b-tourists" className="font-title text-title-lg">
          {t('booking.step.tourists')}
        </h2>
        {editable && !editing ? (
          <Button
            variant="secondary"
            icon={<Pencil strokeWidth={2} />}
            onClick={() => {
              setList(initial());
              setShowErrors(false);
              save.reset();
              setEditing(true);
            }}
          >
            {t('myBookings.editTourists')}
          </Button>
        ) : null}
      </div>
      {editing ? (
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            setShowErrors(true);
            if (check.ok) save.mutate();
          }}
        >
          {list.map((x, i) => (
            <TouristFields
              key={i}
              index={i}
              category={x.birthDate ? categoryFor(x.birthDate, b.startDate!) : (categories[i] ?? 'Adult')}
              value={x}
              errors={showErrors ? check.errors[i] : undefined}
              passports
              minExpiry={check.minExpiry}
              onChange={(patch) => setList(list.map((y, j) => (j === i ? { ...y, ...patch } : y)))}
            />
          ))}
          {showErrors && check.composition ? (
            <FieldError
              id="composition"
              message={t('booking.err.composition', { got: personsText(t, check.composition), want: personsText(t, counts) })}
            />
          ) : null}
          {save.error instanceof ApiError ? (
            <div role="alert" className="rounded-field border border-dashed border-ice-blue/60 p-4 font-body text-body-md">
              <p>{save.error.message}</p>
              {save.error.errors.length ? (
                <ul className="mt-1 list-disc pl-5">
                  {save.error.errors.map((e) => (
                    <li key={e}>{e}</li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}
          <div className="flex gap-3">
            <Button type="submit" disabled={save.isPending} icon={<Check strokeWidth={2} />}>
              {t('myBookings.saveTourists')}
            </Button>
            <Button variant="secondary" onClick={() => setEditing(false)}>
              {t('myBookings.cancelEdit')}
            </Button>
          </div>
        </form>
      ) : b.tourists?.length ? (
        <ul className="flex flex-col divide-y divide-dark-outline-variant font-body text-body-md">
          {b.tourists.map((x) => (
            <li key={x.id} className="flex flex-wrap justify-between gap-3 py-2">
              <span>
                {x.lastName} {x.firstName}
                <span className="text-dark-on-surface-variant">
                  {' '}
                  · {t(`booking.category.${x.category}`)}, {formatDay(parseDateOnly(x.birthDate!), language)}
                </span>
              </span>
              <span className="text-dark-on-surface-variant">
                {x.passportNumber ? `${t('booking.passport')} ${x.passportNumber}` : t('myBookings.noPassport')}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="font-body text-body-md text-dark-on-surface-variant">{t('myBookings.noTourists')}</p>
      )}
    </section>
  );
}

/**
 * Отмена (ФФ-2.6): диалог заранее показывает штраф и возврат цифрами и просит причину.
 * Пока нет Б-3, цифры считаются здесь по тем же правилам, что и на сервере; итог после отмены — от сервера.
 */
function CancelDialog({ booking: b, onDone }: { booking: Booking; onDone: (r: CancelResult) => void }) {
  const { t } = useTranslation();
  const money = useMoney();
  const ref = useRef<HTMLDialogElement>(null);
  const tour = useTour(b.tourId!);
  const [reason, setReason] = useState('');
  const [agree, setAgree] = useState(false);
  const [touched, setTouched] = useState(false);
  const estimate = tour.data
    ? penaltyEstimate(
        tour.data.isDomestic ? 'Domestic' : 'Foreign',
        b.startDate!,
        b.totalAmount ?? 0,
        b.paidAmount ?? 0,
        b.status === 'New',
      )
    : null;
  const send = useMutation({
    mutationFn: () => cancelBooking(b.id!, reason.trim()),
    onSuccess: async (result) => {
      ref.current?.close();
      onDone(result);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['booking', b.id] }),
        queryClient.invalidateQueries({ queryKey: MY_BOOKINGS_KEY }),
      ]);
    },
  });
  const reasonError = touched && !reason.trim() ? t('myBookings.reasonRequired') : undefined;

  return (
    <>
      <Button variant="secondary" icon={<X strokeWidth={2} />} onClick={() => ref.current?.showModal()}>
        {t('myBookings.cancel')}
      </Button>
      <dialog
        ref={ref}
        aria-labelledby="cancel-title"
        className="m-auto w-[min(600px,calc(100vw-48px))] rounded-pill border border-dark-outline-variant bg-dark-surface-container-high p-0 text-dark-on-surface backdrop:bg-black/60"
      >
        <form
          method="dialog"
          className="flex flex-col gap-4 p-6"
          onSubmit={(e) => {
            e.preventDefault();
            setTouched(true);
            if (reason.trim() && agree) send.mutate();
          }}
        >
          <h2 id="cancel-title" className="font-headline text-headline-sm uppercase">
            {t('myBookings.cancelTitle', { number: b.number })}
          </h2>
          {estimate ? (
            <dl
              className="grid grid-cols-2 gap-x-6 gap-y-2 rounded-field bg-dark-surface-container p-4 font-body text-body-md"
              data-testid="cancel-estimate"
            >
              <dt className="text-dark-on-surface-variant">{t('myBookings.daysLeft')}</dt>
              <dd className="text-right tabular-nums">{estimate.days}</dd>
              <dt className="text-dark-on-surface-variant">{t('myBookings.penalty')}</dt>
              <dd className="text-right tabular-nums">
                {estimate.percent} % · {money.short(estimate.penalty)}
              </dd>
              <dt className="text-dark-on-surface-variant">{t('myBookings.paid')}</dt>
              <dd className="text-right tabular-nums">{money.short(b.paidAmount ?? 0)}</dd>
              <dt className="font-label text-label-lg">{t('myBookings.refund')}</dt>
              <dd className="text-right font-label text-label-lg tabular-nums">{money.short(estimate.refund)}</dd>
            </dl>
          ) : (
            <div className="h-28 animate-pulse rounded-field bg-dark-surface-container" aria-busy />
          )}
          <p className="font-body text-body-sm text-dark-on-surface-variant">
            {b.status === 'New' ? t('calc.cancelNew') : t('myBookings.estimateHint')}
          </p>
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-dark-on-surface-variant">{t('myBookings.reason')}</span>
            <textarea
              value={reason}
              maxLength={1000}
              rows={3}
              required
              aria-invalid={reasonError ? true : undefined}
              aria-describedby={reasonError ? 'reason-error' : undefined}
              onChange={(e) => setReason(e.target.value)}
              onBlur={() => setTouched(true)}
              className={cn(
                fieldShellClass(Boolean(reasonError), 'h-auto py-3'),
                'w-full resize-y font-body text-body-md text-on-lapis outline-none',
              )}
            />
            <FieldError id="reason-error" message={reasonError} />
          </label>
          <Checkbox label={t('myBookings.cancelAgree')} checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          {send.isError ? (
            <p role="alert" className="font-body text-body-md">
              {send.error instanceof ApiError && send.error.status < 500 && !send.error.isNetwork
                ? send.error.message
                : t('errors.generic')}
            </p>
          ) : null}
          <div className="flex flex-wrap justify-end gap-3 [&>*]:grow">
            <Button variant="secondary" onClick={() => ref.current?.close()}>
              {t('myBookings.keep')}
            </Button>
            <Button type="submit" disabled={send.isPending || !agree || !estimate}>
              {estimate && estimate.refund > 0
                ? t('myBookings.cancelRefund', { amount: money.short(estimate.refund) })
                : t('myBookings.cancelConfirm')}
            </Button>
          </div>
        </form>
      </dialog>
    </>
  );
}
