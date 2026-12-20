import { forwardRef, lazy, Suspense, useId, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { CalendarDays, Info } from 'lucide-react';
import * as Popover from '@radix-ui/react-popover';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/cn';

const CalendarPanel = lazy(() => import('./CalendarPanel'));

/** Общая «коробка» поля из 11.3: 56 px, радиус 14 px, white/10, рамка white/25, фокус — 2 px sky-accent и свечение. */
export function fieldShellClass(invalid?: boolean, className?: string) {
  return cn(
    'relative flex h-14 items-center gap-3 rounded-field border bg-white/10 px-4',
    'transition-[border-color,box-shadow] duration-state-change ease-state-change',
    // Вторая линия рамки — тенью, чтобы фокус не сдвигал содержимое на 1 px.
    'focus-within:border-sky-accent focus-within:shadow-[inset_0_0_0_1px_#38C6D9,0_0_16px_rgba(56,198,217,0.35)]',
    invalid ? 'border-ice-blue border-dashed' : 'border-white/25',
    className,
  );
}

export const inputClass =
  'w-full min-w-0 bg-transparent p-0 font-body text-body-md text-on-lapis placeholder:text-white/80 outline-none border-0 focus:outline-none';

/** Ошибка без красного (11.1, 11.3): иконка и текст под полем. */
export function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} className="mt-1.5 flex items-start gap-1.5 font-body text-body-sm text-sky-light" role="alert">
      <Info className="mt-0.5 size-4 shrink-0 text-ice-blue" strokeWidth={2} aria-hidden />
      {message}
    </p>
  );
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  icon?: ReactNode;
  error?: string;
  shellClassName?: string;
}

/** Поле с подписью внутри над значением и иконкой ice-blue слева. */
export const Field = forwardRef<HTMLInputElement, FieldProps>(function Field(
  { label, icon, error, className, shellClassName, id, ...rest },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const errorId = `${inputId}-error`;
  const date = rest.type === 'date' || rest.type === 'datetime-local';
  const [picker, setPicker] = useState<HTMLInputElement | null>(null);
  const { t } = useTranslation();
  return (
    <div className={className}>
      <div className="relative">
      <label htmlFor={inputId} className={fieldShellClass(Boolean(error), cn(shellClassName, date && 'pr-12!'))}>
        {icon && !date && <span className="flex shrink-0 text-ice-blue [&_svg]:size-5">{icon}</span>}
        <span className="flex min-w-0 flex-1 flex-col justify-center">
          <span className="mb-1 font-label text-label-sm leading-none text-sky-light">{label}</span>
          <input
            ref={ref}
            id={inputId}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? errorId : undefined}
            className={inputClass}
            {...rest}
            onKeyDown={date ? (event) => {
              if (event.key === 'F4' || (event.altKey && event.key === 'ArrowDown') || event.key === ' ') {
                event.preventDefault();
                if (!rest.readOnly) setPicker(event.currentTarget);
              }
              rest.onKeyDown?.(event);
            } : rest.onKeyDown}
          />
        </span>
      </label>
      {date && (
        <Popover.Root open={Boolean(picker)} onOpenChange={(open) => setPicker(open ? document.getElementById(inputId) as HTMLInputElement : null)}>
          <Popover.Trigger asChild>
            <button type="button" disabled={rest.disabled || rest.readOnly} aria-label={t('dateRange.open')} aria-describedby={inputId}
              className="absolute right-2 top-2 flex size-10 items-center justify-center rounded-field text-ice-blue hover:bg-white/10 data-[state=open]:bg-sky-accent/15">
              <CalendarDays className="size-5" aria-hidden />
            </button>
          </Popover.Trigger>
          {picker && <Popover.Portal container={picker.closest('dialog') ?? document.body}>
            <Popover.Content align="end" sideOffset={12} collisionPadding={12} aria-label={label}
              className="z-[80] max-h-[var(--radix-popover-content-available-height)] w-[316px] overflow-y-auto rounded-[22px] border border-ice-blue/30 bg-dark-surface-container-high p-4 text-on-lapis shadow-2xl">
              <Suspense fallback={<div className="h-80 animate-pulse" />}>
                <CalendarPanel input={picker} close={() => setPicker(null)} />
              </Suspense>
            </Popover.Content>
          </Popover.Portal>}
        </Popover.Root>
      )}
      </div>
      <FieldError id={errorId} message={error} />
    </div>
  );
});
