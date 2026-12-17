import { forwardRef, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import type { Tone } from './Select';

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: ReactNode;
  hint?: ReactNode;
  tone?: Tone;
}

/** Галочка с подписью; вся строка нажимается, высота не меньше 44 px (11.3). */
export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox({ label, hint, tone = 'dark', className, ...rest }, ref) {
  const light = tone === 'light';
  return (
    <label className={cn('flex min-h-[44px] cursor-pointer items-center gap-3 rounded-field', rest.disabled && 'cursor-not-allowed opacity-60', className)}>
      <input
        ref={ref}
        type="checkbox"
        className={cn('size-5 shrink-0 cursor-pointer rounded-sm', light ? 'accent-lake' : 'accent-sky-accent')}
        {...rest}
      />
      <span className="flex min-w-0 flex-1 flex-col">
        <span className={cn('font-body text-body-md', light ? 'text-light-on-surface' : 'text-on-lapis')}>{label}</span>
        {hint ? <span className={cn('font-body text-body-sm', light ? 'text-light-on-surface-variant' : 'text-sky-light')}>{hint}</span> : null}
      </span>
    </label>
  );
});
