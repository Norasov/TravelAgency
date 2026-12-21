import { Photo } from '@/components/Photo';
import { listingImage } from '@/lib/listingImage';
import { useEffect, useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, CalendarClock, Check, ChevronRight, History, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useLocation, useParams, useSearchParams } from 'react-router';
import { useMe } from '@/api/auth';
import { ApiError } from '@/api/client';
import { createBooking, MY_BOOKINGS_KEY, type Booking } from '@/api/bookings';
import { queryClient } from '@/api/queryClient';
import { useExtraServices, useMealPlans, usePriceCalculation, useRoomTypes, useTour, useTourDepartures } from '@/api/tours';
import { ApproxPriceTag, useMoney } from '@/components/Money';
import { ErrorState } from '@/components/ErrorState';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { FieldError, fieldShellClass } from '@/components/ui/Field';
import { Calculator, calcInput, departureBlock, type CalcState } from '@/features/tours/Calculator';
import { cn } from '@/lib/cn';
import { formatDay, parseDateOnly } from '@/lib/format';
import { penaltySchedule } from '@/lib/penalties';
import { usePrefs } from '@/lib/prefs';
import { useStickyTop } from '@/lib/useStickyTop';
import { useToken } from '@/lib/token';
import { TouristFields } from './TouristFields';
import { categoryFor, emptyTourist, personsText, expectedCategories, toInput, validateTourists, type TouristDraft } from './tourists';
import { Countdown } from './Countdown';

const container = 'mx-auto w-full max-w-7xl px-6 xl:px-12';
const DRAFT_KEY = 'ta.draft.tour';
type Step = 1 | 2 | 3;

/** Черновик брони на устройстве (ФФ-2.2). Паспортов в нём нет. */
interface Draft {
  v: 1;
  departureId: string;
  tourId: string;
  calc: CalcState;
  tourists: Omit<TouristDraft, 'passportNumber' | 'passportExpiry'>[];
  comment: string;
  savedAt: string;
}

function readDraft(departureId: string): Draft | null {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null') as Draft | null;
    return d?.v === 1 && d.departureId === departureId ? d : null;
  } catch {
    return null;
  }
}

/** Начальное состояние калькулятора — из ссылки «Забронировать» на карточке тура. */
function calcFromParams(departureId: string, params: URLSearchParams): CalcState {
  const n = (key: string, fallback: number) => {
    const v = Number(params.get(key));
    return params.has(key) && Number.isFinite(v) && v >= 0 ? Math.floor(v) : fallback;
  };
  return {
    departureId,
    roomTypeId: params.get('room') ?? undefined,
    mealPlanId: params.get('meal') ?? undefined,
    adults: Math.max(1, n('adults', 2)),
    children: n('children', 0),
    infants: n('infants', 0),
    services: (params.get('services') ?? '').split(',').filter(Boolean),
  };
}

const resize = (list: TouristDraft[], size: number) => [
  ...list.slice(0, size),
  ...Array.from({ length: Math.max(0, size - list.length) }, emptyTourist),
];

/**
 * Оформление брони тура Э-2.1 (ФФ-2.1): параметры → туристы → проверка и условия отмены → готово.
 * Шаг — в адресе, поэтому «Назад» в браузере возвращает на предыдущий шаг.
 */
export function BookTourPage() {
  const { t } = useTranslation();
  const location = useLocation();
  const { departureId = '' } = useParams();
  const [params, setParams] = useSearchParams();
  const tourId = params.get('tour') ?? readDraft(departureId)?.tourId ?? '';
  const signedIn = useToken((s) => Boolean(s.token));
  const me = useMe();
  const tour = useTour(tourId);
  const departures = useTourDepartures(tourId);

  useEffect(() => {
    document.title = `${t('booking.title')} — TravelAgency`;
  }, [t]);

  if (!signedIn) return <Navigate to={`/login?returnTo=${encodeURIComponent(location.pathname + location.search)}`} replace />;

  const shell = (children: React.ReactNode) => (
    <section className="bg-lapis py-section text-on-lapis">
      <div className={cn(container, 'flex flex-col items-start gap-4')}>{children}</div>
    </section>
  );

  if (!tourId) {
    return shell(
      <>
        <h1 className="font-headline text-headline-lg uppercase">{t('booking.noTour')}</h1>
        <ButtonLink to="/tours">{t('tourPage.toCatalog')}</ButtonLink>
      </>,
    );
  }
  if (me.isError || tour.isError || departures.isError) {
    const error = me.error ?? tour.error ?? departures.error;
    return shell(<ErrorState error={error} onRetry={() => void Promise.all([me.refetch(), tour.refetch(), departures.refetch()])} />);
  }
  if (!me.data || !tour.data || !departures.data) {
    return shell(<div className="h-64 w-full animate-pulse rounded-pill bg-white/10" aria-busy />);
  }
  if (!me.data.roles.includes('Client')) {
    return shell(
      <>
        <h1 className="font-headline text-headline-lg uppercase">{t('booking.onlyClient')}</h1>
        <p className="max-w-prose font-body text-body-lg text-sky-light">{t('booking.onlyClientText')}</p>
      </>,
    );
  }
  return (
    <BookingWizard
      key={departureId}
      departureId={departureId}
      tour={tour.data}
      departures={departures.data}
      fullName={me.data.fullName}
      params={params}
      setParams={setParams}
    />
  );
}

type WizardProps = {
  departureId: string;
  tour: NonNullable<ReturnType<typeof useTour>['data']>;
  departures: NonNullable<ReturnType<typeof useTourDepartures>['data']>;
  fullName: string;
  params: URLSearchParams;
  setParams: ReturnType<typeof useSearchParams>[1];
};

function BookingWizard({ departureId, tour, departures, fullName, params, setParams }: WizardProps) {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const money = useMoney();
  const [draft] = useState(() => readDraft(departureId));
  const [offerDraft, setOfferDraft] = useState(() => Boolean(draft?.tourists.some((x) => x.lastName || x.firstName)));
  const [rawCalc, setCalc] = useState<CalcState>(() => calcFromParams(departureId, params));
  const roomTypes = useRoomTypes();
  // Номер не выбран в ссылке — как на карточке тура, самый простой (наименьший коэффициент).
  const standardRoom = roomTypes.data?.slice().sort((a, b) => (a.priceCoefficient ?? 1) - (b.priceCoefficient ?? 1))[0]?.id;
  const calc: CalcState = { ...rawCalc, roomTypeId: rawCalc.roomTypeId ?? (tour.hotelId ? standardRoom : undefined) };
  const [tourists, setTourists] = useState<TouristDraft[]>(() => resize([], calc.adults + calc.children + calc.infants));
  const [selected,setSelected] = useState(0);
  const [passportsNow, setPassportsNow] = useState(false);
  const [comment, setComment] = useState('');
  const [agree, setAgree] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [done, setDone] = useState<Booking | null>(null);
  const urlStep = Math.min(3, Math.max(1, Number(params.get('step')) || 1)) as Step;

  const departure = departures.find((d) => d.id === calc.departureId);
  const total = calc.adults + calc.children + calc.infants;
  const active = Math.max(0, Math.min(selected,total-1));
  const list = useMemo(() => resize(tourists, total), [tourists, total]);
  const price = usePriceCalculation(calcInput(calc, Boolean(tour.hotelId)));
  const mealPlans = useMealPlans();
  const services = useExtraServices();
  const [stickyRef, stickyTop] = useStickyTop<HTMLElement>();

  // Черновик сохраняется при каждом изменении — паспорта не сохраняются (ФФ-2.2).
  useEffect(() => {
    if (done || offerDraft) return;
    const value: Draft = {
      v: 1,
      departureId,
      tourId: tour.id!,
      calc: rawCalc,
      tourists: list.map(({ lastName, firstName, birthDate }) => ({ lastName, firstName, birthDate })),
      comment,
      savedAt: new Date().toISOString(),
    };
    localStorage.setItem(DRAFT_KEY, JSON.stringify(value));
  }, [rawCalc, list, comment, departureId, tour.id, done, offerDraft]);

  const goStep = (next: Step) => {
    const p = new URLSearchParams(params);
    if (next === 1) p.delete('step');
    else p.set('step', String(next));
    setParams(p, { preventScrollReset: false });
    window.scrollTo({ top: 0 });
  };

  const start = departure?.startDate ?? '';
  const end = departure?.endDate ?? '';
  const check = start ? validateTourists(list, calc, start, end, passportsNow) : null;
  // На «Проверку» по ссылке без заполненных туристов не пускаем — показываем туристов.
  const step: Step = urlStep === 3 && !check?.ok ? 2 : urlStep;
  const categories = expectedCategories(calc.adults, calc.children, calc.infants);
  const blocked = departure ? departureBlock(departure, tour.isDomestic) : 'Closed';

  const send = useMutation({
    mutationFn: () =>
      createBooking({
        departureId: calc.departureId!,
        roomTypeId: tour.hotelId ? calc.roomTypeId : undefined,
        mealPlanId: calc.mealPlanId,
        adults: calc.adults,
        children: calc.children,
        infants: calc.infants,
        extraServiceIds: calc.services,
        manualDiscountPercent: 0,
        comment: comment.trim() || null,
        tourists: list.map((x) => toInput(x, passportsNow)),
      }),
    onSuccess: (booking) => {
      localStorage.removeItem(DRAFT_KEY);
      void queryClient.invalidateQueries({ queryKey: MY_BOOKINGS_KEY });
      void queryClient.invalidateQueries({ queryKey: ['tour', tour.id] });
      setDone(booking);
      window.scrollTo({ top: 0 });
    },
  });

  if (done) return <DoneScreen booking={done} />;

  const restore = () => {
    if (!draft) return;
    setCalc({ ...draft.calc, departureId });
    setTourists(draft.tourists.map((x) => ({ ...emptyTourist(), ...x })));
    setComment(draft.comment);
    setOfferDraft(false);
  };

  const fillMe = () => {
    const [last = '', first = ''] = fullName.split(' ').filter(Boolean);
    setTourists(list.map((x, i) => (i === 0 ? { ...x, lastName: last, firstName: first } : x)));
  };

  const room = roomTypes.data?.find((r) => r.id === calc.roomTypeId);
  const meal = mealPlans.data?.find((m) => m.id === calc.mealPlanId);
  const chosenServices = (services.data ?? []).filter((s) => calc.services.includes(s.id!));
  const result = price.data;
  const steps = [t('booking.step.params'), t('booking.step.tourists'), t('booking.step.review'), t('booking.step.done')];
  const conflict = send.error instanceof ApiError && send.error.status === 409;
  const sendErrors = send.error instanceof ApiError && send.error.status === 400 ? send.error : null;

  return (
    <>
      <section className="bg-lapis text-on-lapis">
        <div className={cn(container, 'flex flex-col gap-5 py-10')}>
          <nav aria-label={t('tourPage.breadcrumbs')}>
            <ol className="flex flex-wrap items-center gap-1.5 font-body text-body-sm text-sky-light">
              <li>
                <Link to="/tours" className="hover:text-sky-accent">
                  {t('nav.tours')}
                </Link>
              </li>
              <ChevronRight className="size-4" aria-hidden />
              <li>
                <Link to={`/tours/${tour.id}`} className="hover:text-sky-accent">
                  {tour.title}
                </Link>
              </li>
            </ol>
          </nav>
          <h1 className="font-headline text-headline-lg uppercase">{t('booking.title')}</h1>
          <ol className="grid grid-cols-4 gap-3" aria-label={t('booking.stepsLabel')}>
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
                  <span
                    className={cn(
                      'flex size-7 shrink-0 items-center justify-center rounded-full font-label text-label-sm',
                      state === 'done' ? 'bg-sky-accent text-on-sky-accent' : 'bg-white/10',
                    )}
                  >
                    {state === 'done' ? <Check className="size-4" strokeWidth={2.5} aria-hidden /> : n}
                  </span>
                  <span className="min-w-0">{label}</span>
                  {state === 'done' ? <span className="sr-only">{t('booking.stepDone')}</span> : null}
                </li>
              );
            })}
          </ol>
          {offerDraft && draft ? (
            <div role="status" className="flex flex-wrap items-center gap-4 rounded-field border border-sky-accent/60 bg-sky-accent/10 p-4">
              <History className="size-6 shrink-0 text-sky-accent" strokeWidth={1.75} aria-hidden />
              <p className="min-w-0 flex-1 font-body text-body-md">
                {t('booking.draftFound', { date: formatDay(new Date(draft.savedAt), language) })}
              </p>
              <Button onClick={restore}>{t('booking.draftContinue')}</Button>
              <Button variant="secondary" onClick={() => setOfferDraft(false)}>
                {t('booking.draftDiscard')}
              </Button>
            </div>
          ) : null}
        </div>
      </section>

      <section className="bg-teal-deep py-12 text-on-teal-deep">
        <div className={cn(container, 'grid grid-cols-12 items-start gap-6 xl:gap-8')}>
          <div className="col-span-7 flex min-w-0 flex-col gap-6 xl:col-span-8">
            {step === 1 ? (
              <>
                <Calculator
                  embedded
                  tour={tour}
                  departures={departures}
                  state={calc}
                  onChange={(patch) => setCalc((c) => ({ ...c, ...patch }))}
                  onShowDepartures={() => undefined}
                />
                <div className="flex justify-end">
                  <Button size="lg" icon={<ArrowRight strokeWidth={2} />} disabled={!result || Boolean(blocked)} onClick={() => goStep(2)}>
                    {t('booking.toTourists')}
                  </Button>
                </div>
              </>
            ) : null}

            {step === 2 ? (
              <div className="participant-form flex flex-col gap-5 rounded-pill border border-white/20 bg-white/10 p-6 xl:p-8">
                <div>
                  <h2 className="font-headline text-headline-sm uppercase">{t('booking.touristsTitle')}</h2>
                  <p className="mt-2 max-w-prose font-body text-body-md text-sky-light">{t('booking.touristsLead')}</p>
                </div>
                <Checkbox
                  label={t('booking.passportsNow')}
                  hint={t('booking.passportsLater')}
                  checked={passportsNow}
                  onChange={(e) => setPassportsNow(e.target.checked)}
                />
                <div className="traveler-summary">
                  <span>{t('booking.step.tourists')} · {active+1} / {total}</span>
                  <progress max={Math.max(1,total)} value={check?.errors.filter(e=>!Object.keys(e).length).length??0} aria-label={t('booking.touristsTitle')}/>
                </div>
                <div className="flex max-h-24 flex-wrap items-center gap-2 overflow-y-auto">
                  {list.map((_,i) => {
                    const valid = check && !Object.keys(check.errors[i] ?? {}).length;
                    return <button key={i} type="button" aria-pressed={i===active} onClick={()=>setSelected(i)}
                      className={i===active ? 'h-10 rounded-full bg-sky-accent px-4 text-on-sky-accent' : 'h-10 rounded-full bg-white/10 px-4'}>
                      {i+1}{valid ? ' ✓' : showErrors ? ' !' : ''}
                    </button>;
                  })}
                </div>
                {list.map((tourist, i) => i===active && (
                  <TouristFields
                    key={i}
                    index={i}
                    category={tourist.birthDate && start ? categoryFor(tourist.birthDate, start) : (categories[i] ?? 'Adult')}
                    value={tourist}
                    errors={showErrors ? check?.errors[i] : undefined}
                    passports={passportsNow}
                    minExpiry={check?.minExpiry ?? ''}
                    onChange={(patch) => setTourists(list.map((x, j) => (j === i ? { ...x, ...patch } : x)))}
                    onMe={i === 0 ? fillMe : undefined}
                  />
                ))}
                {showErrors && check?.composition ? (
                  <FieldError
                    id="composition"
                    message={t('booking.err.composition', {
                      got: personsText(t, check.composition),
                      want: personsText(t, calc),
                    })}
                  />
                ) : null}
                {showErrors && check?.duplicatePassport ? <FieldError id="dup" message={t('booking.err.duplicatePassport')} /> : null}
                <div className="flex justify-between gap-3">
                  <Button variant="secondary" icon={<ArrowLeft strokeWidth={2} />} onClick={() => active>0?setSelected(active-1):goStep(1)}>
                    {t('booking.back')}
                  </Button>
                  <Button
                    size="lg"
                    icon={<ArrowRight strokeWidth={2} />}
                    onClick={() => {
                      setShowErrors(true);
                      if (active < total-1 && !Object.keys(check?.errors[active] ?? {}).length) {
                        setSelected(active+1);
                        setShowErrors(false);
                        return;
                      }
                      const invalid = check?.errors.findIndex(e => Object.keys(e).length > 0) ?? -1;
                      if (invalid >= 0) setSelected(invalid);
                      else if (check?.ok) goStep(3);
                    }}
                  >
                    {active < total-1 ? t('lake.nextTourist') : t('booking.toReview')}
                  </Button>
                </div>
              </div>
            ) : null}

            {step === 3 ? (
              <div className="flex flex-col gap-6 rounded-pill border border-white/20 bg-white/10 p-6 xl:p-8">
                <h2 className="font-headline text-headline-sm uppercase">{t('booking.reviewTitle')}</h2>
                <section aria-labelledby="review-tourists">
                  <h3 id="review-tourists" className="mb-2 font-title text-title-md">
                    {t('booking.step.tourists')}
                  </h3>
                  <ul className="flex flex-col gap-1.5 font-body text-body-md">
                    {list.map((x, i) => (
                      <li key={i} className="flex flex-wrap gap-x-3">
                        <span>
                          {x.lastName} {x.firstName}
                        </span>
                        <span className="text-sky-light">
                          {x.birthDate ? formatDay(parseDateOnly(x.birthDate), language) : ''} ·{' '}
                          {t(`booking.category.${categoryFor(x.birthDate, start)}`)}
                          {passportsNow && x.passportNumber ? ` · ${t('booking.passport')} ${x.passportNumber.toUpperCase()}` : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {!passportsNow ? <p className="mt-2 font-body text-body-sm text-sky-light">{t('booking.passportsLaterReview')}</p> : null}
                </section>

                <section aria-labelledby="review-cancel" className="rounded-lg border border-white/20 bg-white/5 p-5">
                  <h3 id="review-cancel" className="mb-1 flex items-center gap-2 font-title text-title-md">
                    <ShieldCheck className="size-5 text-sky-accent" aria-hidden />
                    {t('booking.cancelTitle')}
                  </h3>
                  <p className="mb-3 font-body text-body-sm text-sky-light">{t('booking.cancelLead')}</p>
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
                      {penaltySchedule(tour.isDomestic ? 'Domestic' : 'Foreign', start).map((row) => (
                        <tr key={row.to} className="border-t border-white/10">
                          <td className="py-2">
                            {row.from
                              ? t('booking.period', {
                                  from: formatDay(parseDateOnly(row.from), language),
                                  to: formatDay(parseDateOnly(row.to), language),
                                })
                              : t('booking.until', { to: formatDay(parseDateOnly(row.to), language) })}
                          </td>
                          <td className="py-2 text-right tabular-nums">
                            {row.percent === 0
                              ? t('booking.free')
                              : `${row.percent} % · ${result ? money.short(Math.round(((result.total ?? 0) * row.percent) / 100)) : ''}`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="mt-3 font-body text-body-sm text-sky-light">{t('calc.cancelNew')}</p>
                </section>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-sky-light">{t('booking.comment')}</span>
                  <textarea
                    value={comment}
                    maxLength={1000}
                    rows={3}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder={t('booking.commentHint')}
                    className={cn(
                      fieldShellClass(false, 'h-auto py-3'),
                      'w-full resize-y font-body text-body-md text-on-lapis outline-none placeholder:text-white/80',
                    )}
                  />
                </label>

                <Checkbox label={t('booking.agree')} checked={agree} onChange={(e) => setAgree(e.target.checked)} />

                {conflict ? (
                  <div role="alert" className="rounded-field border border-dashed border-ice-blue/60 bg-white/5 p-4 font-body text-body-md">
                    {(send.error as ApiError).message}{' '}
                    <Link to={`/tours/${tour.id}`} className="font-label underline underline-offset-4 hover:text-sky-accent">
                      {t('errors.otherDates')}
                    </Link>
                  </div>
                ) : sendErrors ? (
                  <div role="alert" className="rounded-field border border-dashed border-ice-blue/60 bg-white/5 p-4 font-body text-body-md">
                    <p>{sendErrors.message}</p>
                    {sendErrors.errors.length ? (
                      <ul className="mt-1 list-disc pl-5">
                        {sendErrors.errors.map((e) => (
                          <li key={e}>{e}</li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                ) : send.isError ? (
                  <div role="alert" className="rounded-field border border-dashed border-ice-blue/60 bg-white/5 p-4 font-body text-body-md">
                    {t(send.error instanceof ApiError && send.error.isNetwork ? 'errors.network' : 'errors.generic')}
                  </div>
                ) : null}

                <div className="flex justify-between gap-3">
                  <Button variant="secondary" icon={<ArrowLeft strokeWidth={2} />} onClick={() => goStep(2)}>
                    {t('booking.back')}
                  </Button>
                  <Button
                    size="lg"
                    icon={<Check strokeWidth={2} />}
                    disabled={!agree || send.isPending || !result}
                    aria-busy={send.isPending || undefined}
                    onClick={() => send.mutate()}
                  >
                    {send.isPending
                      ? t('booking.sending')
                      : t('booking.submit', { amount: result ? money.short(result.prepayment ?? 0) : '' })}
                  </Button>
                </div>
              </div>
            ) : null}
          </div>

          <aside
            ref={stickyRef}
            style={{ top: stickyTop }}
            className="sticky col-span-5 min-w-0 xl:col-span-4"
            aria-label={t('booking.summary')}
          >
            <div className="flex flex-col gap-4 rounded-pill bg-white p-6 text-light-on-surface" data-surface="light">
              <div className="booking-cover">
                <Photo src={listingImage(tour.imageUrl, tour.title ?? '', 'tours')} alt="" sizes="100px" className="h-16 w-24 rounded-lg" />
                <h2 className="font-title text-title-lg">{tour.title}</h2>
              </div>
              <dl className="flex flex-col gap-2 font-body text-body-md">
                {departure ? (
                  <Row
                    label={t('booking.dates')}
                    value={`${formatDay(parseDateOnly(start), language)} — ${formatDay(parseDateOnly(end), language)}`}
                  />
                ) : null}
                <Row label={t('booking.who')} value={personsText(t, calc)} />
                {room ? <Row label={t('booking.room')} value={room.name ?? ''} /> : null}
                <Row label={t('booking.meal')} value={meal ? `${meal.code} · ${meal.name}` : t('booking.noMeal')} />
                {chosenServices.length ? <Row label={t('booking.services')} value={chosenServices.map((s) => s.name).join(', ')} /> : null}
              </dl>
              <div className="border-t border-light-outline-variant pt-4">
                {result ? (
                  <>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-title text-title-md">{t('calc.total')}</span>
                      <span className="text-right">
                        <span className="block font-headline text-headline-sm tabular-nums text-lake" data-testid="book-total">
                          {money.short(result.total ?? 0)}
                        </span>
                        <ApproxPriceTag prices={result.approxPrices} className="font-body text-body-sm text-light-on-surface-variant" />
                      </span>
                    </div>
                    <div className="mt-2 flex justify-between gap-3 font-body text-body-md">
                      <span>{t('booking.prepaymentNow')}</span>
                      <span className="tabular-nums" data-testid="book-prepayment">
                        {money.short(result.prepayment ?? 0)}
                      </span>
                    </div>
                  </>
                ) : price.isError ? (
                  <p className="font-body text-body-md">{price.error.message}</p>
                ) : (
                  <div className="h-14 animate-pulse rounded-field bg-light-surface-container-low" aria-busy />
                )}
              </div>
              {blocked ? (
                <p role="alert" className="rounded-field bg-light-surface-container-low p-3 font-body text-body-sm">
                  {t('booking.departureBlocked')}{' '}
                  <Link to={`/tours/${tour.id}`} className="font-label underline underline-offset-4">
                    {t('errors.otherDates')}
                  </Link>
                </p>
              ) : null}
              <p className="flex items-start gap-2 font-body text-body-sm text-light-on-surface-variant">
                <CalendarClock className="mt-0.5 size-4 shrink-0" aria-hidden />
                {t('booking.prepayHint')}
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

/** «Готово» (ФФ-2.1): номер брони, сумма предоплаты, обратный отсчёт до ExpiresAt и как оплатить. */
function DoneScreen({ booking }: { booking: Booking }) {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const money = useMoney();
  const expires = new Date(booking.expiresAt!);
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
          <p className="max-w-prose font-body text-body-lg">
            {t('booking.doneLead', {
              amount: money.short(booking.prepaymentAmount ?? 0),
              date: `${formatDay(expires, language)} ${expires.toLocaleTimeString(language === 'en' ? 'en-GB' : 'ru-RU', { hour: '2-digit', minute: '2-digit' })}`,
            })}
          </p>
          <div className="flex flex-wrap gap-3">
            <ButtonLink to={`/account/bookings/${booking.id}`} size="lg">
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
            <p className="mt-3 font-body text-body-sm text-sky-light">{t('booking.payAfter')}</p>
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
