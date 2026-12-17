import { forwardRef, useId, type ReactNode, type SelectHTMLAttributes } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/cn';
import { fieldShellClass } from './Field';

export type Tone = 'dark' | 'light';

/** «Коробка» поля на светлой карточке: белый фон, рамка outline, фокус цвета lake (sky-accent на светлом плохо виден). */
export function lightShellClass(className?: string) {
  return cn(
    'relative flex h-14 items-center gap-3 rounded-field border border-light-outline bg-white px-4 text-light-on-surface',
    'transition-[border-color,box-shadow] duration-state-change ease-state-change',
    'focus-within:border-lake focus-within:shadow-[inset_0_0_0_1px_#085256]',
    className,
  );
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  icon?: ReactNode;
  tone?: Tone;
  shellClassName?: string;
}

/** Выпадающий список с подписью над значением, как у Field (11.3). Список — системный: им удобно пользоваться с клавиатуры. */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, icon, tone = 'dark', className, shellClassName, id, children, ...rest },
  ref,
) {
  const autoId = useId();
  const selectId = id ?? autoId;
  const light = tone === 'light';
  return (
    <div className={cn('min-w-0', className)}>
      <label htmlFor={selectId} className={light ? lightShellClass(shellClassName) : fieldShellClass(false, shellClassName)}>
        {icon && <span className={cn('flex shrink-0 [&_svg]:size-5', light ? 'text-lake' : 'text-ice-blue')}>{icon}</span>}
        <span className="flex min-w-0 flex-1 flex-col justify-center">
          <span className={cn('mb-1 font-label text-label-sm leading-none', light ? 'text-light-on-surface-variant' : 'text-sky-light')}>{label}</span>
          <select
            ref={ref}
            id={selectId}
            className={cn(
              'w-full min-w-0 cursor-pointer appearance-none truncate border-0 bg-transparent p-0 pr-6 font-body text-body-md outline-none',
              light ? 'text-light-on-surface' : 'text-on-lapis [&>option]:bg-dark-surface-container-high [&>option]:text-on-lapis',
            )}
            {...rest}
          >
            {children}
          </select>
        </span>
        <ChevronDown className={cn('pointer-events-none absolute right-4 size-5', light ? 'text-light-on-surface-variant' : 'text-ice-blue')} aria-hidden />
      </label>
    </div>
  );
});
