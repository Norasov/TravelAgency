import { lazy, Suspense, useEffect, useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { CalendarDays, Globe2, Hotel, Languages, MapPin, Moon, Route } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Select } from '@/components/ui/Select';
import { Checkbox } from '@/components/ui/Checkbox';
import { Field, fieldShellClass } from '@/components/ui/Field';
import { Button } from '@/components/ui/Button';
import type { Range } from '@/components/DateRange';
import { TOUR_TYPES, useCountries, useDebounced, useDestinations, type TourQuery } from '@/api/tours';
import { formatShortDay, parseDateOnly, toDateOnly } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';
import { cn } from '@/lib/cn';

const DateRange = lazy(() => import('@/components/DateRange').then((m) => ({ default: m.DateRange })));

const popoverClass = cn(
  'z-40 rounded-pill border border-white/20 bg-dark-surface-container-high p-5 text-on-lapis shadow-lg',
  'data-[state=open]:animate-[menu-in_240ms_cubic-bezier(0.2,0,0,1)] data-[state=closed]:animate-[menu-out_160ms_cubic-bezier(0.3,0,1,1)]',
);

/** Число из поля цены: пусто — без ограничения. Применяется через 500 мс после ввода, а не на каждую цифру. */
function PriceField({ label, value, onCommit }: { label: string; value?: number; onCommit: (v?: number) => void }) {
  const [text, setText] = useState(value != null ? String(value) : '');
  const debounced = useDebounced(text, 500);
  // Сброс фильтров или «Назад» меняют цену в адресе — поле показывает новое значение.
  const [shown, setShown] = useState(value);
  if (shown !== value) {
    setShown(value);
    setText(value != null ? String(value) : '');
  }
  useEffect(() => {
    const n = debounced.trim() === '' ? undefined : Number(debounced.replace(/\s/g, ''));
    if (n !== value && (n === undefined || (!Number.isNaN(n) && n >= 0))) onCommit(n);
    // onCommit и value меняются вместе с адресом; запускаем только после паузы в вводе.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);
  return <Field label={label} inputMode="numeric" value={text} onChange={(e) => setText(e.target.value.replace(/[^\d\s]/g, ''))} />;
}

interface Props {
  query: TourQuery;
  update: (patch: Partial<TourQuery>) => void;
  onReset: () => void;
  /** «Туры выходного дня»: страна зафиксирована — Таджикистан. */
  domesticOnly?: boolean;
}

/** Колонка фильтров каталога (ТЗ 3.1, ФФ-1.2): все поля TourFilter, кроме служебного PartnerId. */
export function TourFilters({ query, update, onReset, domesticOnly }: Props) {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const countries = useCountries();
  const destinations = useDestinations();
  const [datesOpen, setDatesOpen] = useState(false);

  const range: Range = {
    from: query.dateFrom ? parseDateOnly(query.dateFrom) : undefined,
    to: query.dateTo ? parseDateOnly(query.dateTo) : undefined,
  };
  const datesText =
    range.from && range.to
      ? `${formatShortDay(range.from, language)} — ${formatShortDay(range.to, language)}`
      : range.from
        ? `${formatShortDay(range.from, language)} — …`
        : '';

  const domesticCountry = countries.data?.find((c) => c.name === 'Таджикистан' || c.name === 'Tajikistan' || c.name === 'Тоҷикистон');
  const visibleDestinations = (destinations.data ?? []).filter((d) => {
    if (query.countryId) return d.countryId === query.countryId;
    if (query.domestic || domesticOnly) return !domesticCountry || d.countryId === domesticCountry.id;
    return true;
  });

  return (
    <form role="search" aria-label={t('catalog.filters')} className="flex flex-col gap-3 rounded-pill border border-white/20 bg-white/10 p-4 xl:p-5" onSubmit={(e) => e.preventDefault()}>
      <h2 className="font-label text-label-md uppercase tracking-wider text-ice-blue">{t('catalog.filters')}</h2>

      {domesticOnly ? null : (
        <Select
          label={t('catalog.country')}
          icon={<Globe2 strokeWidth={1.75} />}
          value={query.countryId ?? ''}
          onChange={(e) => update({ countryId: e.target.value || undefined, destinationId: undefined })}
        >
          <option value="">{t('catalog.anyCountry')}</option>
          {countries.data?.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
      )}

      <Select
        label={t('catalog.destination')}
        icon={<MapPin strokeWidth={1.75} />}
        value={query.destinationId ?? ''}
        onChange={(e) => update({ destinationId: e.target.value || undefined })}
      >
        <option value="">{t('catalog.anyDestination')}</option>
        {visibleDestinations.map((d) => (
          <option key={d.id} value={d.id}>
            {d.name}
          </option>
        ))}
      </Select>

      <Popover.Root open={datesOpen} onOpenChange={setDatesOpen}>
        <Popover.Trigger asChild>
          <button type="button" className={cn(fieldShellClass(), 'text-left focus-visible:outline-none')}>
            <CalendarDays className="size-5 shrink-0 text-ice-blue" strokeWidth={1.75} aria-hidden />
            <span className="flex min-w-0 flex-1 flex-col justify-center">
              <span className="mb-1 font-label text-label-sm leading-none text-sky-light">{t('catalog.dates')}</span>
              <span className={cn('truncate font-body text-body-md', datesText ? 'text-on-lapis' : 'text-white/80')}>{datesText || t('catalog.anyDates')}</span>
            </span>
          </button>
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content className={popoverClass} sideOffset={8} align="start" collisionPadding={16}>
            <Suspense fallback={<div className="h-[360px] w-[584px]" />}>
              <DateRange
                value={range}
                onChange={(r) => update({ dateFrom: r.from ? toDateOnly(r.from) : undefined, dateTo: r.to ? toDateOnly(r.to) : undefined })}
                onDone={() => setDatesOpen(false)}
              />
            </Suspense>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>

      <Select label={t('catalog.type')} icon={<Route strokeWidth={1.75} />} value={query.tourType ?? ''} onChange={(e) => update({ tourType: (e.target.value || undefined) as TourQuery['tourType'] })}>
        <option value="">{t('catalog.anyType')}</option>
        {TOUR_TYPES.map((type) => (
          <option key={type} value={type}>
            {t(`tourTypes.${type}`)}
          </option>
        ))}
      </Select>

      <Select
        label={t('catalog.nights')}
        icon={<Moon strokeWidth={1.75} />}
        value={query.nights ?? ''}
        onChange={(e) => update({ nights: e.target.value === '' ? undefined : Number(e.target.value) })}
      >
        <option value="">{t('catalog.anyNights')}</option>
        <option value="0">{t('catalog.dayTrip')}</option>
        {Array.from({ length: 14 }, (_, i) => i + 1).map((n) => (
          <option key={n} value={n}>
            {t('catalog.nights', { count: n })}
          </option>
        ))}
      </Select>

      {/* Узкая колонка фильтров до 1280 px: поля цены друг под другом, чтобы подпись и число помещались. */}
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-2 xl:gap-2">
        <PriceField label={t('catalog.priceFrom')} value={query.priceFrom} onCommit={(v) => update({ priceFrom: v })} />
        <PriceField label={t('catalog.priceTo')} value={query.priceTo} onCommit={(v) => update({ priceTo: v })} />
      </div>

      {domesticOnly ? null : (
        <Select
          label={t('catalog.stars')}
          icon={<Hotel strokeWidth={1.75} />}
          value={query.hotelStars ?? ''}
          onChange={(e) => update({ hotelStars: e.target.value === '' ? undefined : Number(e.target.value) })}
        >
          <option value="">{t('catalog.any')}</option>
          {[3, 4, 5].map((n) => (
            <option key={n} value={n}>
              {t('catalog.stars', { count: n })}
            </option>
          ))}
        </Select>
      )}

      <Select label={t('catalog.guide')} icon={<Languages strokeWidth={1.75} />} value={query.guideLanguage ?? ''} onChange={(e) => update({ guideLanguage: e.target.value || undefined })}>
        <option value="">{t('catalog.anyGuide')}</option>
        {(['tg', 'ru', 'en'] as const).map((l) => (
          <option key={l} value={l}>
            {t(`guideLanguages.${l}`)}
          </option>
        ))}
      </Select>

      <div className="flex flex-col gap-1">
        {domesticOnly ? null : (
          <Checkbox label={t('catalog.domestic')} checked={query.domestic === true} onChange={(e) => update({ domestic: e.target.checked || undefined, countryId: undefined })} />
        )}
        <Checkbox label={t('catalog.weekend')} hint={t('catalog.weekendHint')} checked={query.weekend === true} onChange={(e) => update({ weekend: e.target.checked || undefined })} />
        <Checkbox label={t('catalog.available')} checked={query.onlyAvailable === true} onChange={(e) => update({ onlyAvailable: e.target.checked || undefined })} />
      </div>

      <Button variant="secondary" onClick={onReset}>
        {t('catalog.reset')}
      </Button>
    </form>
  );
}
