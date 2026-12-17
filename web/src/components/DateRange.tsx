import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  addDays,
  addMonths,
  endOfMonth,
  isAfter,
  isBefore,
  isSameDay,
  isWithinInterval,
  startOfDay,
  startOfMonth,
  startOfWeek,
} from 'date-fns';
import { formatDay, formatMonthTitle, weekdayShortNames } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';
import { cn } from '@/lib/cn';

export interface Range {
  from?: Date;
  to?: Date;
}

interface Props {
  value: Range;
  onChange: (range: Range) => void;
  onDone?: () => void;
}

function MonthGrid({ month, value, onPick, hover, setHover }: {
  month: Date;
  value: Range;
  onPick: (d: Date) => void;
  hover?: Date;
  setHover: (d?: Date) => void;
}) {
  const language = usePrefs((s) => s.language);
  const today = startOfDay(new Date());
  const first = startOfWeek(startOfMonth(month), { weekStartsOn: 1 });
  const last = endOfMonth(month);
  const days: Date[] = [];
  for (let d = first; !isAfter(d, last) || days.length % 7 !== 0; d = addDays(d, 1)) days.push(d);
  const end = value.to ?? (value.from && hover && isAfter(hover, value.from) ? hover : undefined);

  return (
    <div className="w-[280px]">
      <p className="mb-2 text-center font-title text-title-md">{formatMonthTitle(month, language)}</p>
      <div className="grid grid-cols-7 text-center font-label text-label-sm text-sky-light">
        {weekdayShortNames(language).map((w) => (
          <span key={w} className="py-1" aria-hidden>
            {w}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7" role="grid">
        {days.map((d) => {
          const outside = d.getMonth() !== month.getMonth();
          const past = isBefore(d, today);
          const isStart = value.from && isSameDay(d, value.from);
          const isEnd = end && isSameDay(d, end);
          const inRange = value.from && end && isWithinInterval(d, { start: value.from, end });
          if (outside) return <span key={d.toISOString()} />;
          return (
            <button
              key={d.toISOString()}
              type="button"
              disabled={past}
              onClick={() => onPick(d)}
              onMouseEnter={() => setHover(d)}
              aria-pressed={Boolean(isStart || isEnd)}
              aria-label={formatDay(d, language)}
              className={cn(
                'm-0.5 flex h-9 items-center justify-center rounded-sm font-body text-body-sm tabular-nums',
                'transition-colors duration-state-change ease-state-change',
                past ? 'cursor-not-allowed text-white/35 line-through decoration-white/25' : 'hover:bg-white/15',
                inRange && !isStart && !isEnd && 'bg-white/10',
                (isStart || isEnd) && 'bg-sky-accent font-medium text-on-sky-accent hover:bg-sky-accent',
              )}
            >
              {d.getDate()}
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Один календарь с выбором диапазона (ФФ-1.5): первое нажатие — начало, второе — конец. */
export function DateRange({ value, onChange, onDone }: Props) {
  const { t } = useTranslation();
  const [month, setMonth] = useState(() => startOfMonth(value.from ?? new Date()));
  const [hover, setHover] = useState<Date>();
  const canGoBack = isAfter(month, startOfMonth(new Date()));

  const pick = (d: Date) => {
    if (!value.from || value.to || isBefore(d, value.from)) onChange({ from: d, to: undefined });
    else onChange({ from: value.from, to: d });
  };

  return (
    <div onMouseLeave={() => setHover(undefined)}>
      <div className="relative flex gap-6">
        <button
          type="button"
          onClick={() => setMonth(addMonths(month, -1))}
          disabled={!canGoBack}
          aria-label={t('dateRange.prevMonth')}
          className="absolute left-0 top-0 flex size-8 items-center justify-center rounded-sm hover:bg-white/10 disabled:opacity-40"
        >
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => setMonth(addMonths(month, 1))}
          aria-label={t('dateRange.nextMonth')}
          className="absolute right-0 top-0 flex size-8 items-center justify-center rounded-sm hover:bg-white/10"
        >
          <ChevronRight className="size-5" aria-hidden />
        </button>
        <MonthGrid month={month} value={value} onPick={pick} hover={hover} setHover={setHover} />
        <MonthGrid month={addMonths(month, 1)} value={value} onPick={pick} hover={hover} setHover={setHover} />
      </div>
      <div className="mt-3 flex items-center justify-between gap-3 border-t border-white/15 pt-3">
        <p className="font-body text-body-sm text-sky-light" aria-live="polite">
          {value.from && !value.to ? t('dateRange.pickEnd') : ''}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            className="min-h-[40px] rounded-field px-3 font-label text-label-md hover:bg-white/10"
            onClick={() => onChange({})}
          >
            {t('dateRange.clear')}
          </button>
          <button
            type="button"
            className="min-h-[40px] rounded-field bg-sky-accent px-4 font-label text-label-md text-on-sky-accent hover:opacity-90"
            onClick={onDone}
          >
            {t('dateRange.done')}
          </button>
        </div>
      </div>
    </div>
  );
}
