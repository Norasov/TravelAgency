import { Minus, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/cn';
import type { Tone } from './Select';

interface StepperProps {
  title: string;
  hint?: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  tone?: Tone;
}

/** Число людей или ночей кнопками «−» и «+» (ТЗ 3.2). */
export function Stepper({ title, hint, value, min, max, onChange, tone = 'dark' }: StepperProps) {
  const { t } = useTranslation();
  const light = tone === 'light';
  const btn = cn(
    'flex size-10 items-center justify-center rounded-full border disabled:cursor-not-allowed disabled:opacity-40',
    light ? 'border-light-outline text-light-on-surface hover:bg-light-surface-container-low' : 'border-white/25 hover:bg-white/10',
  );
  return (
    <div className="flex items-center justify-between gap-4 py-2">
      <div className="min-w-0">
        <p className={cn('font-title text-title-md', light ? 'text-light-on-surface' : 'text-on-lapis')}>{title}</p>
        {hint ? <p className={cn('font-body text-body-sm', light ? 'text-light-on-surface-variant' : 'text-sky-light')}>{hint}</p> : null}
      </div>
      <div className="flex shrink-0 items-center gap-3">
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
