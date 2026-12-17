import { useMemo } from 'react';
import { Info, LogIn, ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Select } from '@/components/ui/Select';
import { Stepper } from '@/components/ui/Stepper';
import { Checkbox } from '@/components/ui/Checkbox';
import { buttonClass } from '@/components/ui/Button';
import { ApproxPriceTag, useMoney } from '@/components/Money';
import { ApiError } from '@/api/client';
import type { TourDetails } from '@/api/catalog';
import { useExtraServices, useMealPlans, usePriceCalculation, useRoomTypes, type Departure } from '@/api/tours';
import { formatDay, formatNumber, parseDateOnly } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';
import { useToken } from '@/lib/token';
import { cn } from '@/lib/cn';

export interface CalcState {
  departureId?: string;
  roomTypeId?: string;
  mealPlanId?: string;
  adults: number;
  children: number;
  infants: number;
  services: string[];
}

/**
 * Выезд можно забронировать онлайн: открыт, есть места и до начала не меньше Booking:MinDaysBeforeStart (4 дня)
 * или, для тура по Таджикистану, DomesticMinDaysBeforeStart (1 день) — ТЗ backend 6.1, ФТ-12.4.
 */
export function departureBlock(d: Departure, domestic = false): 'Closed' | 'Cancelled' | 'Completed' | 'full' | 'soon' | null {
  if (d.status && d.status !== 'Open') return d.status;
  if ((d.freeSeats ?? 0) <= 0) return 'full';
  const days = (parseDateOnly(d.startDate!).getTime() - new Date().setHours(0, 0, 0, 0)) / 86_400_000;
  if (days < (domestic ? 1 : 4)) return 'soon';
  return null;
}

/** Запрос расчёта цены; null — пока не выбраны выезд и, если у тура есть отель, номер. Один и тот же на карточке тура и в брони. */
export function calcInput(state: CalcState, hasHotel: boolean) {
  return state.departureId && (!hasHotel || state.roomTypeId)
    ? {
        departureId: state.departureId,
        roomTypeId: hasHotel ? state.roomTypeId : undefined,
        mealPlanId: state.mealPlanId,
        adults: state.adults,
        children: state.children,
        infants: state.infants,
        extraServiceIds: state.services,
        manualDiscountPercent: 0,
      }
    : null;
}

/** Число в разбивке: «1,15», «2,7» — запятая для ru и tg, точка для en. */
function factor(value: number, lang: string) {
  return new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'ru-RU', { maximumFractionDigits: 2 }).format(value);
}

function Line({ label, hint, amount, muted, negative }: { label: string; hint?: string; amount: string; muted?: boolean; negative?: boolean }) {
  return (
    <div className={cn('flex items-start justify-between gap-4 py-1.5', muted && 'text-light-on-surface-variant')}>
      <dt className="min-w-0">
        <span className="font-body text-body-md">{label}</span>
        {hint ? <span className="block break-words font-body text-body-sm text-light-on-surface-variant tabular-nums">{hint}</span> : null}
      </dt>
      <dd className={cn('shrink-0 font-body text-body-md tabular-nums', negative && 'text-lake')}>{amount}</dd>
    </div>
  );
}

interface Props {
  tour: TourDetails;
  departures: Departure[];
  state: CalcState;
  onChange: (patch: Partial<CalcState>) => void;
  onShowDepartures: () => void;
  /** На странице брони: без кнопки «Забронировать» и условий отмены (они на шаге «Проверка»). */
  embedded?: boolean;
}

/**
 * Калькулятор карточки тура (ФФ-1.3, 11.4): правая колонка на светлой карточке.
 * Цену считает только сервер (POST /pricing/calculate через 400 мс), здесь — показ разбивки.
 */
export function Calculator({ tour, departures, state, onChange, onShowDepartures, embedded }: Props) {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const money = useMoney();
  const roomTypes = useRoomTypes();
  const mealPlans = useMealPlans();
  const services = useExtraServices();
  const hasHotel = Boolean(tour.hotelId);

  const bookable = departures.filter((d) => !departureBlock(d, tour.isDomestic));
  const departure = departures.find((d) => d.id === state.departureId);
  const room = roomTypes.data?.find((r) => r.id === state.roomTypeId);
  const meal = mealPlans.data?.find((m) => m.id === state.mealPlanId);
  const activeServices = (services.data ?? []).filter((s) => s.isActive !== false);

  const input = useMemo(() => calcInput(state, hasHotel), [state, hasHotel]);
  const calc = usePriceCalculation(input);
  const result = calc.data;
  const conflict = calc.error instanceof ApiError && calc.error.status === 409 ? calc.error.message : null;

  const bookParams = new URLSearchParams();
  if (state.roomTypeId) bookParams.set('room', state.roomTypeId);
  if (state.mealPlanId) bookParams.set('meal', state.mealPlanId);
  bookParams.set('adults', String(state.adults));
  if (state.children) bookParams.set('children', String(state.children));
  if (state.infants) bookParams.set('infants', String(state.infants));
  if (state.services.length) bookParams.set('services', state.services.join(','));
  // Тур — в адресе: у сайта нет запроса «выезд по id», а странице брони нужны тур и его выезды.
  bookParams.set('tour', tour.id!);
  const bookUrl = state.departureId ? `/book/tour/${state.departureId}?${bookParams}` : '';
  const signedIn = useToken((s) => Boolean(s.token));

  const appliedCount = result?.discounts?.filter((d) => d.applied).length ?? 0;
  const persons = result?.persons ?? state.adults + 0.7 * state.children;
  const baseHint =
    result && departure
      ? [
          result.basePriceCurrency === 'TJS'
            ? formatNumber(result.basePriceOriginal ?? 0, language)
            : `${formatNumber(result.basePriceOriginal ?? 0, language)} ${result.basePriceCurrency} × ${factor(result.exchangeRate ?? 1, language)}`,
          factor(departure.seasonCoefficient ?? 1, language),
          room ? factor(room.priceCoefficient ?? 1, language) : null,
          factor(persons, language),
        ]
          .filter(Boolean)
          .join(' × ')
      : undefined;

  return (
    <div data-surface="light" className="flex flex-col gap-5 rounded-xl border border-light-outline-variant bg-light-surface-container-lowest p-5 text-light-on-surface shadow-lg xl:p-6">
      <h2 className="font-headline text-headline-sm uppercase text-light-primary">{t('calc.title')}</h2>

      <Select
        tone="light"
        label={t('calc.departure')}
        value={state.departureId ?? ''}
        onChange={(e) => onChange({ departureId: e.target.value || undefined })}
        disabled={departures.length === 0}
      >
        {bookable.length === 0 ? <option value="">{t('calc.noDepartures')}</option> : null}
        {departures.map((d) => {
          const block = departureBlock(d, tour.isDomestic);
          return (
            <option key={d.id} value={d.id} disabled={Boolean(block)}>
              {formatDay(parseDateOnly(d.startDate!), language)} — {formatDay(parseDateOnly(d.endDate!), language)}
              {block ? ` · ${t(`tourPage.${block}`)}` : ` · ${t('tour.seatsLeft', { count: d.freeSeats })}`}
            </option>
          );
        })}
      </Select>

      {hasHotel ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 font-label text-label-md text-light-on-surface-variant">{t('calc.room')}</legend>
          <div className="grid grid-cols-2 gap-2">
            {roomTypes.data
              ?.slice()
              .sort((a, b) => (a.priceCoefficient ?? 1) - (b.priceCoefficient ?? 1))
              .map((r) => (
                <label
                  key={r.id}
                  className={cn(
                    'flex min-h-[48px] cursor-pointer items-center justify-between gap-2 rounded-field border px-3 py-2 transition-colors',
                    state.roomTypeId === r.id ? 'border-lake bg-light-secondary-container' : 'border-light-outline-variant hover:bg-light-surface-container-low',
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <input type="radio" name="room" className="accent-lake" checked={state.roomTypeId === r.id} onChange={() => onChange({ roomTypeId: r.id })} />
                    <span className="truncate font-label text-label-md">{r.name}</span>
                  </span>
                  <span className="shrink-0 font-body text-body-sm text-light-on-surface-variant tabular-nums">{t('calc.coefficient', { value: factor(r.priceCoefficient ?? 1, language) })}</span>
                </label>
              ))}
          </div>
        </fieldset>
      ) : null}

      <Select tone="light" label={t('calc.meal')} value={state.mealPlanId ?? ''} onChange={(e) => onChange({ mealPlanId: e.target.value || undefined })}>
        {mealPlans.data
          ?.slice()
          .sort((a, b) => (a.pricePerNight ?? 0) - (b.pricePerNight ?? 0))
          .map((m) => (
            <option key={m.id} value={m.pricePerNight ? m.id : ''}>
              {m.pricePerNight ? t('calc.mealOption', { name: `${m.code} · ${m.name}`, price: money.short(m.pricePerNight) }) : `${m.code} · ${m.name}`}
            </option>
          ))}
      </Select>

      <fieldset className="flex flex-col">
        <legend className="mb-1 font-label text-label-md text-light-on-surface-variant">{t('calc.tourists')}</legend>
        <Stepper tone="light" title={t('calc.adults')} hint={t('calc.adultsHint')} value={state.adults} min={1} max={20} onChange={(v) => onChange({ adults: v })} />
        <Stepper tone="light" title={t('calc.children')} hint={t('calc.childrenHint')} value={state.children} min={0} max={20} onChange={(v) => onChange({ children: v })} />
        <Stepper tone="light" title={t('calc.infants')} hint={t('calc.infantsHint')} value={state.infants} min={0} max={10} onChange={(v) => onChange({ infants: v })} />
      </fieldset>

      {activeServices.length ? (
        <fieldset className="flex flex-col">
          <legend className="mb-1 font-label text-label-md text-light-on-surface-variant">{t('calc.services')}</legend>
          {activeServices.map((s) => (
            <Checkbox
              key={s.id}
              tone="light"
              label={s.name}
              hint={t(`calc.${s.priceType}`, { price: money.short(s.price ?? 0) })}
              checked={state.services.includes(s.id!)}
              onChange={(e) => onChange({ services: e.target.checked ? [...state.services, s.id!] : state.services.filter((x) => x !== s.id) })}
            />
          ))}
        </fieldset>
      ) : null}

      <div className="border-t border-light-outline-variant pt-4" aria-live="polite" aria-busy={calc.isFetching}>
        {conflict ? (
          <div className="flex flex-col items-start gap-3 rounded-field bg-light-tertiary-container p-4 text-light-on-tertiary-container" role="alert">
            <p className="flex items-start gap-2 font-body text-body-md">
              <Info className="mt-0.5 size-5 shrink-0" aria-hidden />
              {conflict}
            </p>
            <button type="button" className="font-label text-label-md underline underline-offset-4" onClick={onShowDepartures}>
              {t('calc.otherDates')}
            </button>
          </div>
        ) : calc.isError && !result ? (
          <p className="font-body text-body-md" role="alert">
            {t('errors.generic')}{' '}
            <button type="button" className="font-label underline underline-offset-4" onClick={() => void calc.refetch()}>
              {t('errors.retry')}
            </button>
          </p>
        ) : !result ? (
          <div className="flex flex-col gap-2" aria-hidden>
            <div className="skeleton h-5 w-full rounded-sm" />
            <div className="skeleton h-5 w-4/5 rounded-sm" />
            <div className="skeleton h-8 w-3/5 rounded-sm" />
          </div>
        ) : (
          <div className={cn('transition-opacity', calc.isFetching && 'opacity-60')}>
            <h3 className="mb-1 font-label text-label-md text-light-on-surface-variant">{t('calc.breakdown')}</h3>
            <dl className="divide-y divide-light-outline-variant/60">
              <Line label={t('calc.persons')} hint={t('calc.personsHint')} amount={factor(persons, language)} />
              <Line label={hasHotel ? t('calc.base') : t('calc.baseDomestic')} hint={baseHint} amount={money.short(result.baseAmount ?? 0)} />
              {result.mealAmount ? (
                <Line
                  label={t('calc.mealLine')}
                  hint={meal ? `${formatNumber(meal.pricePerNight ?? 0, language)} × ${result.nights} × ${factor(persons, language)}` : undefined}
                  amount={money.short(result.mealAmount)}
                />
              ) : null}
              {result.services?.map((s) => (
                <Line key={s.extraServiceId} label={s.name ?? ''} hint={`${formatNumber(s.unitPrice ?? 0, language)} × ${s.quantity}`} amount={money.short(s.amount ?? 0)} />
              ))}
              <Line label={t('calc.subtotal')} amount={money.short(result.subtotal ?? 0)} />
              {result.discounts?.map((d) => (
                <Line
                  key={d.code}
                  label={`${t(`calc.${d.code}`, { defaultValue: d.name })} · ${factor(d.percent ?? 0, language)} %`}
                  hint={d.applied ? undefined : t('calc.notApplied')}
                  // Сумму скидки даёт сервер; если сработала одна скидка, она стоит в её строке.
                  amount={d.applied ? (appliedCount === 1 ? `−${money.short(result.discountAmount ?? 0)}` : '✓') : '—'}
                  muted={!d.applied}
                  negative={d.applied}
                />
              ))}
              {appliedCount > 1 ? (
                <Line label={`${t('calc.discount')} · ${factor(result.discountPercent ?? 0, language)} %`} amount={`−${money.short(result.discountAmount ?? 0)}`} negative />
              ) : null}
            </dl>
            <div className="mt-3 flex items-end justify-between gap-4 border-t border-light-outline-variant pt-3">
              <span className="font-title text-title-lg">{t('calc.total')}</span>
              <span className="flex flex-col items-end">
                <span className="font-headline text-headline-sm text-lake tabular-nums" data-testid="calc-total">
                  {money.short(result.total ?? 0)}
                </span>
                <ApproxPriceTag prices={result.approxPrices} className="font-body text-body-sm text-light-on-surface-variant" />
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between gap-4 font-body text-body-md">
              <span>{t('calc.prepayment', { percent: factor(result.prepaymentPercent ?? 30, language) })}</span>
              <span className="tabular-nums" data-testid="calc-prepayment">
                {money.short(result.prepayment ?? 0)}
              </span>
            </div>
            <p className="mt-1 font-body text-body-sm text-light-on-surface-variant">
              {(result.prepaymentPercent ?? 30) >= 100 ? t('calc.prepaymentFull') : t('calc.prepayRule')} {t('calc.seats', { count: result.seats })}
            </p>
          </div>
        )}
      </div>

      {embedded ? null : signedIn ? (
        <Link to={bookUrl} className={buttonClass('primary', 'lg', cn('w-full', (!result || conflict) && 'pointer-events-none opacity-60'))} aria-disabled={!result || Boolean(conflict)}>
          {t('calc.book')}
        </Link>
      ) : (
        <div className="flex flex-col gap-2">
          <Link
            to={`/login?returnTo=${encodeURIComponent(bookUrl)}`}
            className={buttonClass('primary', 'lg', cn('w-full', (!result || conflict) && 'pointer-events-none opacity-60'))}
            aria-disabled={!result || Boolean(conflict)}
          >
            <LogIn className="size-5" aria-hidden />
            {t('calc.loginToBook')}
          </Link>
          <p className="font-body text-body-sm text-light-on-surface-variant">{t('calc.loginHint')}</p>
        </div>
      )}

      {embedded ? null : (
        <div className="rounded-field bg-light-surface-container-low p-4">
        <h3 className="mb-1 flex items-center gap-2 font-label text-label-md text-light-primary">
          <ShieldCheck className="size-4" aria-hidden />
          {t('calc.cancellation')}
        </h3>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          {tour.isDomestic ? t('calc.cancelDomestic') : t('calc.cancelForeign')} {t('calc.cancelNew')}
        </p>
        </div>
      )}
    </div>
  );
}
