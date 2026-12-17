import { lazy, Suspense, useState, type ReactNode } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { CalendarDays, MapPin, Minus, Plus, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import type { Range } from './DateRange';

// Календарь открывается по нажатию — его код грузится отдельно и не утяжеляет первый экран.
const DateRange = lazy(() => import('./DateRange').then((m) => ({ default: m.DateRange })));
import { formatShortDay, toDateOnly } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';
import { cn } from '@/lib/cn';

const segment = cn(
  'relative flex h-14 min-w-0 items-center gap-2.5 rounded-field px-3 text-left xl:gap-3 xl:px-4',
  'transition-[box-shadow] duration-state-change ease-state-change',
  'focus-within:shadow-[0_0_0_2px_#38C6D9,0_0_16px_rgba(56,198,217,0.35)]',
);

const popoverClass = cn(
  'z-40 rounded-pill border border-white/20 bg-dark-surface-container-high p-5 text-on-lapis shadow-lg',
  'data-[state=open]:animate-[menu-in_240ms_cubic-bezier(0.2,0,0,1)] data-[state=closed]:animate-[menu-out_160ms_cubic-bezier(0.3,0,1,1)]',
);

function SegmentLabel({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <>
      <span className="flex shrink-0 text-ice-blue [&_svg]:size-5" aria-hidden>
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col justify-center">
        <span className="mb-1 font-label text-label-sm leading-none text-sky-light">{label}</span>
        {children}
      </span>
    </>
  );
}

function Stepper({ title, hint, value, min, max, onChange }: {
  title: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  const { t } = useTranslation();
  const btn = 'flex size-10 items-center justify-center rounded-full border border-white/25 hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed';
  return (
    <div className="flex items-center justify-between gap-6 py-2">
      <div>
        <p className="font-title text-title-md">{title}</p>
        <p className="font-body text-body-sm text-sky-light">{hint}</p>
      </div>
      <div className="flex items-center gap-3">
        <button type="button" className={btn} disabled={value <= min} onClick={() => onChange(value - 1)} aria-label={t('search.decrease', { what: title })}>
          <Minus className="size-4" aria-hidden />
        </button>
        <span className="w-6 text-center font-title text-title-md tabular-nums" aria-live="polite">
          {value}
        </span>
        <button type="button" className={btn} disabled={value >= max} onClick={() => onChange(value + 1)} aria-label={t('search.increase', { what: title })}>
          <Plus className="size-4" aria-hidden />
        </button>
      </div>
    </div>
  );
}

/**
 * Строка поиска первого экрана (11.3): одна «пилюля» радиусом 20 px на white/10 с размытием фона,
 * поля «Куда», «Когда», «Кто едет» через тонкие разделители и «Найти поездку» справа. Фильтры уходят в адрес каталога.
 */
export function SearchPill({ className }: { className?: string }) {
  const { t } = useTranslation();
  const language = usePrefs((s) => s.language);
  const navigate = useNavigate();
  const [where, setWhere] = useState('');
  const [range, setRange] = useState<Range>({});
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [datesOpen, setDatesOpen] = useState(false);
  const [guestsOpen, setGuestsOpen] = useState(false);

  const datesText =
    range.from && range.to
      ? `${formatShortDay(range.from, language)} — ${formatShortDay(range.to, language)}`
      : range.from
        ? `${formatShortDay(range.from, language)} — …`
        : '';
  const guestsText = [t('search.adults', { count: adults }), children > 0 ? t('search.children', { count: children }) : null]
    .filter(Boolean)
    .join(', ');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (where.trim()) params.set('q', where.trim());
    if (range.from) params.set('dateFrom', toDateOnly(range.from));
    if (range.to) params.set('dateTo', toDateOnly(range.to));
    params.set('adults', String(adults));
    if (children) params.set('children', String(children));
    navigate(`/tours?${params.toString()}`);
  };

  return (
    <form
      role="search"
      aria-label={t('search.label')}
      onSubmit={submit}
      className={cn('flex w-full max-w-5xl items-center rounded-pill border border-white/25 bg-white/10 p-2 shadow-lg backdrop-blur-xs', className)}
    >
      <div className="grid min-w-0 flex-1 grid-cols-12 items-center divide-x divide-white/20">
        <label className={cn(segment, 'col-span-5')}>
          <SegmentLabel icon={<MapPin strokeWidth={1.75} />} label={t('search.where')}>
            <input
              type="search"
              value={where}
              onChange={(e) => setWhere(e.target.value)}
              placeholder={t('search.wherePlaceholder')}
              className="w-full min-w-0 border-0 bg-transparent p-0 font-body text-body-md font-medium text-on-lapis outline-none placeholder:text-white/60 [&::-webkit-search-cancel-button]:hidden"
            />
          </SegmentLabel>
        </label>

        <Popover.Root open={datesOpen} onOpenChange={setDatesOpen}>
          <Popover.Trigger asChild>
            <button type="button" className={cn(segment, 'col-span-3 focus-visible:outline-none focus-visible:shadow-[0_0_0_2px_#38C6D9,0_0_16px_rgba(56,198,217,0.35)]')}>
              <SegmentLabel icon={<CalendarDays strokeWidth={1.75} />} label={t('search.when')}>
                <span className={cn('truncate font-body text-body-md font-medium', datesText ? 'text-on-lapis' : 'text-white/60')}>
                  {datesText || t('search.whenPlaceholder')}
                </span>
              </SegmentLabel>
            </button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content className={popoverClass} sideOffset={12} align="start" collisionPadding={16}>
              <Suspense fallback={<div className="h-[360px] w-[584px]" />}>
                <DateRange value={range} onChange={setRange} onDone={() => setDatesOpen(false)} />
              </Suspense>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>

        <Popover.Root open={guestsOpen} onOpenChange={setGuestsOpen}>
          <Popover.Trigger asChild>
            <button type="button" className={cn(segment, 'col-span-4 focus-visible:outline-none focus-visible:shadow-[0_0_0_2px_#38C6D9,0_0_16px_rgba(56,198,217,0.35)]')}>
              <SegmentLabel icon={<Users strokeWidth={1.75} />} label={t('search.who')}>
                <span className="truncate font-body text-body-md font-medium text-on-lapis">{guestsText}</span>
              </SegmentLabel>
            </button>
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Content className={cn(popoverClass, 'w-[340px] max-w-[calc(100vw-32px)]')} sideOffset={12} align="end" collisionPadding={16}>
              <Stepper title={t('search.adultsTitle')} hint={t('search.adultsHint')} value={adults} min={1} max={20} onChange={setAdults} />
              <Stepper title={t('search.childrenTitle')} hint={t('search.childrenHint')} value={children} min={0} max={10} onChange={setChildren} />
              <div className="mt-3 flex justify-end border-t border-white/15 pt-3">
                <button
                  type="button"
                  className="min-h-[40px] rounded-field bg-sky-accent px-4 font-label text-label-md text-on-sky-accent hover:opacity-90"
                  onClick={() => setGuestsOpen(false)}
                >
                  {t('search.done')}
                </button>
              </div>
            </Popover.Content>
          </Popover.Portal>
        </Popover.Root>
      </div>
      <button
        type="submit"
        className="ml-2 flex h-14 shrink-0 items-center justify-center whitespace-nowrap rounded-field bg-sky-accent px-5 text-on-sky-accent xl:px-7 transition-opacity duration-state-change ease-state-change hover:opacity-90"
      >
        <span className="font-label text-label-lg">{t('search.submit')}</span>
      </button>
    </form>
  );
}
