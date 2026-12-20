import { useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatDay, formatMonthTitle, parseDateOnly, toDateOnly, weekdayShortNames } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';
import { cn } from '@/lib/cn';

const action = 'flex h-9 items-center justify-center rounded-xl px-2 font-label text-label-md hover:bg-white/10 disabled:opacity-30';
const cell = 'h-10 rounded-xl font-body text-body-sm tabular-nums enabled:hover:bg-white/15 disabled:text-white/35';
const accent = 'bg-sky-accent font-semibold text-on-sky-accent enabled:hover:bg-sky-accent';

export default function CalendarPanel({ input, close }: { input: HTMLInputElement; close: () => void }) {
  const { t } = useTranslation();
  const lang = usePrefs((s) => s.language);
  const today = toDateOnly(new Date());
  const selected = input.value.slice(0, 10);
  const min = input.min.slice(0, 10) || '0001-01-01';
  const max = input.max.slice(0, 10) || '9999-12-31';
  const [month, setMonth] = useState(() => {
    const date = selected || today;
    const start = parseDateOnly(date < min ? min : date > max ? max : date);
    start.setDate(1);
    return start;
  });
  const [mode, setMode] = useState<'days' | 'years' | 'months'>('days');
  const year = month.getFullYear();
  const index = month.getMonth();
  const firstYear = Math.floor(year / 12) * 12;
  const lower = Number(min.slice(0, 4));
  const upper = Number(max.slice(0, 4));
  const allowed = (d: string) => d >= min && d <= max;
  const pick = (day: string) => {
    let value = day;
    if (day && input.type === 'datetime-local') {
      value += input.value.slice(10) || 'T00:00';
      if (input.max && value > input.max) value = input.max;
      if (input.min && value < input.min) value = input.min;
    }
    // Передаём тот же ввод управляемым полям React и формам react-hook-form.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    close();
  };
  const move = (step: number) => setMonth(new Date(year + (mode === 'years' ? step * 12 : 0), index + (mode === 'days' ? step : 0), 1));
  const title = formatMonthTitle(month, lang);
  const days = new Date(year, index + 1, 0).getDate();

  return (
    <>
      <div className="mb-3 flex items-center justify-between">
        {mode === 'months' ? (
          <button type="button" className={action} onClick={() => setMode('years')}><ChevronLeft className="size-4" />{year}</button>
        ) : (
          <>
            <button type="button" className={action} aria-label={mode === 'days' ? t('dateRange.prevMonth') : String(firstYear - 1)}
              disabled={mode === 'days' ? toDateOnly(month) <= min : firstYear <= Math.max(100, lower)} onClick={() => move(-1)}>
              <ChevronLeft className="size-5" />
            </button>
            <button type="button" className={cn(action, 'gap-1 text-sky-light')} onClick={() => setMode(mode === 'years' ? 'days' : 'years')}>
              {mode === 'days' ? title : `${firstYear} – ${firstYear + 11}`} <ChevronDown className="size-4" />
            </button>
            <button type="button" className={action} aria-label={mode === 'days' ? t('dateRange.nextMonth') : String(firstYear + 12)}
              disabled={mode === 'days' ? toDateOnly(new Date(year, index, days)) >= max : firstYear + 11 >= upper} onClick={() => move(1)}>
              <ChevronRight className="size-5" />
            </button>
          </>
        )}
      </div>
      {mode === 'days' ? (
        <div className="grid grid-cols-7 text-center">
          {weekdayShortNames(lang).map((name, i) => <span key={i} className="pb-2 font-label text-label-sm text-ice-blue">{name}</span>)}
          {Array.from({ length: days }, (_, i) => {
            const date = new Date(year, index, i + 1);
            const key = toDateOnly(date);
            return <button key={key} type="button" disabled={!allowed(key)} aria-label={formatDay(date, lang)}
              aria-pressed={key === selected} aria-current={key === today ? 'date' : undefined}
              style={i === 0 ? { gridColumnStart: month.getDay() || 7 } : undefined}
              className={cn(cell, key === selected ? accent : key === today && 'ring-1 ring-inset ring-sky-accent text-sky-accent')}
              onClick={() => pick(key)}>{i + 1}</button>;
          })}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-1">
          {Array.from({ length: 12 }, (_, i) => {
            const y = firstYear + i;
            const date = new Date(year, i, 1);
            return mode === 'years' ? (
              <button type="button" key={y} className={cn(cell, y === year && accent)} disabled={y < lower || y > upper}
                onClick={() => { setMonth(new Date(y, index, 1)); setMode('months'); }}>{y}</button>
            ) : (
              <button type="button" key={i} className={cn(cell, i === index && accent)}
                disabled={toDateOnly(date) > max || toDateOnly(new Date(year, i + 1, 0)) < min}
                onClick={() => { setMonth(date); setMode('days'); }}>{formatMonthTitle(date, lang).split(' ')[0]}</button>
            );
          })}
        </div>
      )}
      <div className="mt-3 flex justify-between border-t border-white/15 pt-2">
        <button type="button" className={cn(action, 'text-sky-light')} onClick={() => mode === 'days' ? pick('') : setMode('days')}>
          {t(mode === 'days' ? 'dateRange.clear' : 'dateRange.back')}
        </button>
        <button type="button" className={cn(action, 'text-sky-accent')} disabled={!allowed(today)} onClick={() => pick(today)}>{t('dateRange.today')}</button>
      </div>
    </>
  );
}
