import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, Check, Plus, Search, UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { createBooking } from '@/api/bookings';
import { refreshStaff, useBookableTours, useClient, useClients } from '@/api/staff';
import { SEARCH_DELAY, useDebounced, useMealPlans, usePriceCalculation, useRoomTypes, useTour, useTourDepartures } from '@/api/tours';
import { ErrorState } from '@/components/ErrorState';
import { useMoney } from '@/components/Money';
import { toast } from '@/components/Toast';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Field, FieldError } from '@/components/ui/Field';
import { Select } from '@/components/ui/Select';
import { TouristFields } from '@/features/booking/TouristFields';
import { categoryFor, emptyTourist, expectedCategories, personsText, toInput, validateTourists, type TouristDraft } from '@/features/booking/tourists';
import { Calculator, calcInput, departureBlock, type CalcState } from '@/features/tours/Calculator';
import { cn } from '@/lib/cn';
import { formatDay, parseDateOnly } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';
import { ClientForm } from './ClientForm';
import { Dialog, LeaveGuard, PageHead, Panel, SaveError, TextArea, useAllowSavedNavigation, useReportDirty, type DialogHandle } from './ui';

type Step = 1 | 2 | 3 | 4;

const resize = (list: TouristDraft[], size: number) => [...list.slice(0, size), ...Array.from({ length: Math.max(0, size - list.length) }, emptyTourist)];

/**
 * Новая бронь в офисе Э-3.6 (ФФ-3.4): клиент (поиск или создание на месте) → выезд и параметры → туристы → проверка
 * с ручной скидкой 0–10 % и обязательным комментарием. Клиент, тур и шаг — в адресе.
 */
export function NewBookingPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const clientId = params.get('client') ?? '';
  const tourId = params.get('tour') ?? '';
  const urlStep = Math.min(4, Math.max(1, Number(params.get('step')) || 1)) as Step;

  useEffect(() => {
    document.title = `${t('staff.newBooking')} — TravelAgency`;
  }, [t]);

  const go = (patch: Record<string, string | undefined>) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(patch)) {
        if (v) next.set(k, v);
        else next.delete(k);
      }
      return next;
    });

  return (
    <LeaveGuard>
      <Wizard key={`${clientId}:${tourId}`} clientId={clientId} tourId={tourId} urlStep={urlStep} go={go} />
    </LeaveGuard>
  );
}

function Wizard({ clientId, tourId, urlStep, go }: { clientId: string; tourId: string; urlStep: Step; go: (p: Record<string, string | undefined>) => void }) {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const money = useMoney();
  const navigate = useNavigate();
  const allowSavedNavigation = useAllowSavedNavigation();
  const client = useClient(clientId);
  const tour = useTour(tourId);
  const departures = useTourDepartures(tourId);
  const roomTypes = useRoomTypes();
  const mealPlans = useMealPlans();
  const [rawCalc, setCalc] = useState<CalcState>({ departureId: undefined, adults: 2, children: 0, infants: 0, services: [] });
  const standardRoom = roomTypes.data?.slice().sort((a, b) => (a.priceCoefficient ?? 1) - (b.priceCoefficient ?? 1))[0]?.id;
  const hasHotel = Boolean(tour.data?.hotelId);
  const calc: CalcState = { ...rawCalc, roomTypeId: rawCalc.roomTypeId ?? (hasHotel ? standardRoom : undefined) };
  const total = calc.adults + calc.children + calc.infants;
  const [selected, setSelected] = useState(0);
  const active = Math.max(0, Math.min(selected, total - 1));
  const [tourists, setTourists] = useState<TouristDraft[]>([]);
  const list = useMemo(() => resize(tourists, total), [tourists, total]);
  const [passportsNow, setPassportsNow] = useState(true);
  const [showErrors, setShowErrors] = useState(false);
  const [discount, setDiscount] = useState('0');
  const [comment, setComment] = useState('');
  useReportDirty('new-booking', Boolean(clientId) && list.some((x) => x.lastName || x.firstName));

  const departure = departures.data?.find((d) => d.id === calc.departureId);
  const start = departure?.startDate ?? '';
  const end = departure?.endDate ?? '';
  const check = start ? validateTourists(list, calc, start, end, passportsNow) : null;
  const percent = Number(discount.replace(',', '.'));
  const discountError = !(percent >= 0 && percent <= 10) ? t('staff.discountRange') : percent > 0 && !comment.trim() ? t('staff.discountComment') : undefined;
  const base = tour.data ? calcInput(calc, hasHotel) : null;
  const price = usePriceCalculation(base ? { ...base, clientId: clientId || undefined, manualDiscountPercent: discountError ? 0 : percent } : null);
  const blocked = departure && tour.data ? departureBlock(departure, Boolean(tour.data.isDomestic)) : 'Closed';

  // Шаг из адреса не пускает дальше незаполненного: без клиента — шаг 1, без выезда — шаг 2, без туристов — шаг 3.
  const step: Step = !client.data ? 1 : urlStep >= 3 && (!price.data || blocked) ? 2 : urlStep === 4 && !check?.ok ? 3 : urlStep;

  const send = useMutation({
    mutationFn: () =>
      createBooking({
        clientId,
        departureId: calc.departureId!,
        roomTypeId: hasHotel ? calc.roomTypeId : undefined,
        mealPlanId: calc.mealPlanId,
        adults: calc.adults,
        children: calc.children,
        infants: calc.infants,
        extraServiceIds: calc.services,
        manualDiscountPercent: percent,
        comment: comment.trim() || null,
        tourists: list.map((x) => toInput(x, passportsNow)),
      }),
    onSuccess: async (booking) => {
      toast(t('staff.created', { number: booking.number }));
      setTourists([]);
      await refreshStaff();
      allowSavedNavigation();
      navigate(`/staff/bookings/${booking.id}`);
    },
  });

  const fillClient = () => {
    const c = client.data;
    if (!c) return;
    setTourists(list.map((x, i) => (i === 0 ? { ...x, lastName: c.lastName ?? '', firstName: c.firstName ?? '', birthDate: c.birthDate ?? '', passportNumber: c.passportNumber ?? '', passportExpiry: c.passportExpiry ?? '' } : x)));
  };

  const steps = [t('staff.step.client'), t('booking.step.params'), t('booking.step.tourists'), t('booking.step.review')];
  const room = roomTypes.data?.find((r) => r.id === calc.roomTypeId);
  const meal = mealPlans.data?.find((m) => m.id === calc.mealPlanId);
  const day = (v: string) => formatDay(parseDateOnly(v), language);
  const failed = [client, tour, departures].find((q) => q.isError && q.fetchStatus !== 'idle');

  return (
    <div className="agent-booking flex flex-col gap-6">
      <PageHead title={t('staff.newBooking')} />
      <ol className="grid grid-cols-4 gap-3" aria-label={t('booking.stepsLabel')}>
        {steps.map((label, i) => {
          const n = (i + 1) as Step;
          const state = n < step ? 'done' : n === step ? 'current' : 'next';
          return (
            <li key={label}>
              <button
                type="button"
                disabled={n > step}
                aria-current={state === 'current' ? 'step' : undefined}
                onClick={() => go({ step: n === 1 ? undefined : String(n) })}
                className={cn(
                  'flex w-full items-center gap-3 rounded-field border px-4 py-3 text-left font-label text-label-md',
                  state === 'current' ? 'border-sky-accent bg-sky-accent/15' : 'border-dark-outline-variant',
                  state === 'next' && 'text-dark-on-surface-variant',
                  state === 'done' && 'hover:bg-white/5',
                )}
              >
                <span className={cn('flex size-7 shrink-0 items-center justify-center rounded-full font-label text-label-sm', state === 'done' ? 'bg-sky-accent text-on-sky-accent' : 'bg-white/10')}>
                  {state === 'done' ? <Check className="size-4" strokeWidth={2.5} aria-hidden /> : n}
                </span>
                {label}
              </button>
            </li>
          );
        })}
      </ol>

      {failed ? <ErrorState error={failed.error} onRetry={() => void failed.refetch()} /> : null}

      <div className="grid grid-cols-12 items-start gap-6">
        <div className="col-span-8 flex min-w-0 flex-col gap-6">
          {step === 1 ? <ClientStep selected={clientId} onPick={(id) => go({ client: id, step: '2' })} /> : null}

          {step === 2 ? (
            <>
              <Panel title={t('staff.step.tour')}>
                <TourPicker value={tourId} onChange={(id) => go({ tour: id || undefined, step: '2' })} />
              </Panel>
              {tour.data && departures.data ? (
                <Calculator embedded tour={tour.data} departures={departures.data} state={calc} onChange={(patch) => setCalc((c) => ({ ...c, ...patch }))} onShowDepartures={() => undefined} />
              ) : tourId ? (
                <div className="h-96 animate-pulse rounded-pill bg-dark-surface-container-low" aria-busy />
              ) : null}
              <div className="flex justify-between gap-3">
                <Button variant="secondary" icon={<ArrowLeft strokeWidth={2} />} onClick={() => go({ step: undefined })}>
                  {t('booking.back')}
                </Button>
                <Button icon={<ArrowRight strokeWidth={2} />} disabled={!price.data || Boolean(blocked)} onClick={() => go({ step: '3' })}>
                  {t('booking.toTourists')}
                </Button>
              </div>
            </>
          ) : null}

          {step === 3 ? (
            <Panel title={t('booking.touristsTitle')}>
              <Checkbox label={t('booking.passportsNow')} hint={t('staff.passportsHint')} checked={passportsNow} onChange={(e) => setPassportsNow(e.target.checked)} />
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
              {list.map((tourist, i) => i === active && (
                <TouristFields
                  key={i}
                  index={i}
                  category={tourist.birthDate && start ? categoryFor(tourist.birthDate, start) : (expectedCategories(calc.adults, calc.children, calc.infants)[i] ?? 'Adult')}
                  value={tourist}
                  errors={showErrors ? check?.errors[i] : undefined}
                  passports={passportsNow}
                  minExpiry={check?.minExpiry ?? ''}
                  onChange={(patch) => setTourists(list.map((x, j) => (j === i ? { ...x, ...patch } : x)))}
                  onMe={i === 0 ? fillClient : undefined}
                  meLabel={i === 0 ? t('staff.fillClient') : undefined}
                />
              ))}
              {showErrors && check?.composition ? <FieldError id="composition" message={t('booking.err.composition', { got: personsText(t, check.composition), want: personsText(t, calc) })} /> : null}
              {showErrors && check?.duplicatePassport ? <FieldError id="dup" message={t('booking.err.duplicatePassport')} /> : null}
              <div className="flex justify-between gap-3">
                <Button variant="secondary" icon={<ArrowLeft strokeWidth={2} />} onClick={() => active > 0 ? setSelected(active - 1) : go({ step: '2' })}>
                  {t('booking.back')}
                </Button>
                <Button
                  icon={<ArrowRight strokeWidth={2} />}
                  onClick={() => {
                    setShowErrors(true);
                    if (active < total - 1 && !Object.keys(check?.errors[active] ?? {}).length) {
                      setSelected(active + 1);
                      setShowErrors(false);
                      return;
                    }
                    const invalid = check?.errors.findIndex(e => Object.keys(e).length > 0) ?? -1;
                    if (invalid >= 0) setSelected(invalid);
                    else if (check?.ok) go({ step: '4' });
                  }}
                >
                  {active < total - 1 ? t('lake.nextTourist') : t('booking.toReview')}
                </Button>
              </div>
            </Panel>
          ) : null}

          {step === 4 ? (
            <Panel title={t('booking.reviewTitle')}>
              <ul className="flex flex-col gap-1.5 font-body text-body-md">
                {list.map((x, i) => (
                  <li key={i}>
                    {x.lastName} {x.firstName}
                    <span className="text-dark-on-surface-variant">
                      {' '}
                      · {x.birthDate ? day(x.birthDate) : ''} · {t(`booking.category.${categoryFor(x.birthDate, start)}`)}
                      {passportsNow && x.passportNumber ? ` · ${t('booking.passport')} ${x.passportNumber.toUpperCase()}` : ''}
                    </span>
                  </li>
                ))}
              </ul>
              <Field label={t('staff.manualDiscount')} inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} error={discountError} />
              <TextArea id="new-comment" label={t('staff.commentLabel')} value={comment} onChange={setComment} />
              <SaveError error={send.error} />
              <div className="flex justify-between gap-3">
                <Button variant="secondary" icon={<ArrowLeft strokeWidth={2} />} onClick={() => go({ step: '3' })}>
                  {t('booking.back')}
                </Button>
                <Button icon={<Check strokeWidth={2} />} disabled={send.isPending || Boolean(discountError) || !price.data} aria-busy={send.isPending || undefined} onClick={() => send.mutate()}>
                  {t('staff.createBooking')}
                </Button>
              </div>
            </Panel>
          ) : null}
        </div>

        <aside className="col-span-4 flex min-w-0 flex-col gap-4 rounded-pill bg-white p-6 text-light-on-surface" data-surface="light" aria-label={t('booking.summary')}>
          <h2 className="font-title text-title-lg">{t('booking.summary')}</h2>
          <dl className="flex flex-col gap-2 font-body text-body-md">
            <Row label={t('staff.col.client')} value={client.data ? `${client.data.lastName} ${client.data.firstName}` : '—'} />
            {tour.data ? <Row label={t('staff.col.tour')} value={tour.data.title ?? ''} /> : null}
            {departure ? <Row label={t('booking.dates')} value={`${day(start)} — ${day(end)}`} /> : null}
            {tour.data ? <Row label={t('booking.who')} value={personsText(t, calc)} /> : null}
            {room ? <Row label={t('booking.room')} value={room.name ?? ''} /> : null}
            {meal ? <Row label={t('booking.meal')} value={meal.name ?? ''} /> : null}
          </dl>
          {price.data ? (
            <div className="flex flex-col gap-1 border-t border-light-outline-variant pt-4 font-body text-body-md">
              {price.data.discounts?.filter((d) => d.applied).map((d, i) => (
                <div key={i} className="flex justify-between gap-3 text-light-on-surface-variant">
                  <span>{d.name}</span>
                  <span className="tabular-nums">−{d.percent} %</span>
                </div>
              ))}
              <span className="font-title text-title-md">{t('calc.total')}</span>
              <span className="font-headline text-headline-sm tabular-nums text-lake" data-testid="new-total">
                {money.short(price.data.total ?? 0)}
              </span>
              <span className="flex justify-between gap-3">
                <span>{t('booking.prepaymentNow')}</span>
                <span className="tabular-nums">{money.short(price.data.prepayment ?? 0)}</span>
              </span>
            </div>
          ) : null}
        </aside>
      </div>
    </div>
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

/** Шаг «Клиент»: поиск по ФИО, телефону, email или новый клиент прямо здесь. */
function ClientStep({ selected, onPick }: { selected: string; onPick: (id: string) => void }) {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const [text, setText] = useState('');
  const typed = useDebounced(text.trim(), SEARCH_DELAY);
  const clients = useClients(typed, 1);
  const dialog = useRef<DialogHandle>(null);
  return (
    <Panel
      title={t('staff.step.client')}
      actions={
        <Button variant="secondary" icon={<Plus strokeWidth={2} />} onClick={() => dialog.current?.open()}>
          {t('staff.client.new')}
        </Button>
      }
    >
      <Field type="search" autoFocus label={t('staff.client.search')} placeholder={t('staff.client.searchHint')} icon={<Search />} value={text} onChange={(e) => setText(e.target.value)} />
      <ul className={cn('flex flex-col divide-y divide-dark-outline-variant', clients.isPlaceholderData && 'opacity-60')} aria-busy={clients.isFetching}>
        {(clients.data?.data ?? []).slice(0, 8).map((c) => (
          <li key={c.id}>
            <button
              type="button"
              onClick={() => onPick(c.id!)}
              aria-pressed={c.id === selected}
              className="flex w-full items-center gap-3 px-2 py-3 text-left font-body text-body-md hover:bg-white/5"
            >
              <UserRound className="size-5 shrink-0 text-sky-accent" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="font-label text-label-lg">{c.fullName}</span>
                <span className="block text-body-sm text-dark-on-surface-variant">
                  {c.phone} · {formatDay(parseDateOnly(c.birthDate!), language)}
                  {c.email ? ` · ${c.email}` : ''}
                </span>
              </span>
              <ArrowRight className="size-5 text-dark-on-surface-variant" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      {clients.data?.data?.length === 0 ? (
        <p className="font-body text-body-md text-dark-on-surface-variant">
          {t('staff.client.nothing', { text: typed })}{' '}
          <button type="button" className="font-label text-sky-accent underline underline-offset-4" onClick={() => dialog.current?.open()}>
            {t('staff.client.new')}
          </button>
        </p>
      ) : null}
      <Dialog ref={dialog} title={t('staff.client.new')} wide>
        <ClientForm
          onSaved={(c) => {
            dialog.current?.close();
            onPick(c.id!);
          }}
          onCancel={() => dialog.current?.close()}
        />
      </Dialog>
      <Link to="/staff/clients" className="self-start font-label text-label-md text-dark-on-surface-variant hover:text-sky-accent">
        {t('staff.client.all')}
      </Link>
    </Panel>
  );
}

function TourPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { t } = useTranslation();
  const tours = useBookableTours();
  return (
    <Select label={t('staff.col.tour')} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="">{t('staff.tours.pick')}</option>
      {(tours.data?.data ?? []).map((x) => (
        <option key={x.id} value={x.id}>
          {x.title} · {x.destinationName}
        </option>
      ))}
    </Select>
  );
}
