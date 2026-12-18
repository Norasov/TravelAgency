import { lazy, Suspense, useState } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { CalendarDays } from 'lucide-react';
import { fieldShellClass } from '@/components/ui/Field';
import { formatShortDay, parseDateOnly, toDateOnly } from '@/lib/format';
import { usePrefs } from '@/lib/prefs';
import { cn } from '@/lib/cn';

const DateRange = lazy(() => import('@/components/DateRange').then((m) => ({ default: m.DateRange })));

export const popoverClass = cn(
  'z-40 rounded-pill border border-white/20 bg-dark-surface-container-high p-5 text-on-lapis shadow-lg',
  'data-[state=open]:animate-[menu-in_240ms_cubic-bezier(0.2,0,0,1)] data-[state=closed]:animate-[menu-out_160ms_cubic-bezier(0.3,0,1,1)]',
);

interface Props {
  label: string;
  placeholder: string;
  from?: string;
  to?: string;
  onChange: (from?: string, to?: string) => void;
  className?: string;
}

/** Поле дат «с — по»: один календарь с выбором диапазона во всплывающем окне (ФФ-1.5). Даты — yyyy-mm-dd. */
export function DatesField({ label, placeholder, from, to, onChange, className }: Props) {
  const language = usePrefs((s) => s.language);
  const [open, setOpen] = useState(false);
  const range = { from: from ? parseDateOnly(from) : undefined, to: to ? parseDateOnly(to) : undefined };
  const text =
    range.from && range.to
      ? `${formatShortDay(range.from, language)} — ${formatShortDay(range.to, language)}`
      : range.from
        ? `${formatShortDay(range.from, language)} — …`
        : '';
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button type="button" className={cn(fieldShellClass(), 'text-left focus-visible:outline-none', className)}>
          <CalendarDays className="size-5 shrink-0 text-ice-blue" strokeWidth={1.75} aria-hidden />
          <span className="flex min-w-0 flex-1 flex-col justify-center">
            <span className="mb-1 font-label text-label-sm leading-none text-sky-light">{label}</span>
            <span className={cn('truncate font-body text-body-md', text ? 'text-on-lapis' : 'text-white/80')}>{text || placeholder}</span>
          </span>
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className={popoverClass} sideOffset={8} align="start" collisionPadding={16}>
          <Suspense fallback={<div className="h-[360px] w-[584px]" />}>
            <DateRange
              value={range}
              onChange={(r) => onChange(r.from ? toDateOnly(r.from) : undefined, r.to ? toDateOnly(r.to) : undefined)}
              onDone={() => setOpen(false)}
            />
          </Suspense>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
